import { defineStore } from 'pinia';
import { spacesService } from '../services/spaces';
import { attempt } from '@/shared/lib/attempt';
import { useUserStore } from '@/shared/session/user';
import type { SharedExpense, Space, SpaceLook, SpaceMember } from '../types/Space';

function me(): { id: string; member: SpaceMember } | null {
  const user = useUserStore().user;
  if (!user) return null;
  return { id: user.id, member: { name: user.email.split('@')[0], email: user.email.toLowerCase() } };
}

let stopSpaces: (() => void) | null = null;
let stopInvites: (() => void) | null = null;
const stopExpenses = new Map<string, () => void>();

const byDateDesc = (list: SharedExpense[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

export const useSpaceStore = defineStore('spaces', {
  state: () => ({
    spaces: [] as Space[],
    invites: [] as Space[],
    expenses: {} as Record<string, SharedExpense[]>,
    isLoading: false,
    error: ''
  }),

  getters: {
    byId: (state) => (id: string) => state.spaces.find(s => s.id === id),
    // Pagos que otros miembros dicen haberme hecho y que aún tengo que aceptar o rechazar.
    incomingPayments(state): { space: Space; expense: SharedExpense }[] {
      const me = useUserStore().user?.id;
      if (!me) return [];
      return state.spaces.flatMap(space =>
        (state.expenses[space.id] ?? []).filter(e => e.payment?.state === 'proposed' && e.payment.to === me).map(expense => ({ space, expense }))
      );
    }
  },

  actions: {
    async load() {
      this.spaces = [];
      this.invites = [];
      const user = me();
      if (!user) return;

      this.isLoading = true;
      await attempt(m => (this.error = m), 'No se pudieron cargar los espacios', async () => {
        const [mine, invited] = await Promise.all([spacesService.listMine(user.id), spacesService.listInvites(user.member.email)]);
        this.spaces = mine;
        this.invites = invited.filter(s => !s.memberIds.includes(user.id));
        await Promise.all(mine.map(s => this.loadExpenses(s.id)));
      });
      this.isLoading = false;
    },

    // Escucha los cambios en directo: gastos nuevos, pagos y invitaciones llegan sin recargar.
    startSync() {
      this.stopSync();
      const user = me();
      if (!user) return;
      const fail = (error: Error) => (this.error = error.message || 'Se perdió la conexión con los espacios');

      stopSpaces = spacesService.watchMine(user.id, (list, pending) => {
        this.spaces = list;
        const ids = new Set(list.map(s => s.id));
        for (const [id, stop] of stopExpenses) {
          if (ids.has(id)) continue;
          stop();
          stopExpenses.delete(id);
          delete this.expenses[id];
        }
        for (const id of ids) {
          // Un espacio recién creado todavía no existe para el servidor: leer sus gastos ahora daría "sin permisos".
          if (stopExpenses.has(id) || pending.has(id)) continue;
          const onLost = (error: Error) => {
            // Se olvida el aviso para que el siguiente cambio del espacio vuelva a intentarlo.
            stopExpenses.get(id)?.();
            stopExpenses.delete(id);
            fail(error);
          };
          stopExpenses.set(id, spacesService.watchExpenses(id, items => (this.expenses[id] = byDateDesc(items)), onLost));
        }
      }, fail);

      stopInvites = spacesService.watchInvites(user.member.email, list => {
        this.invites = list.filter(s => !s.memberIds.includes(user.id));
      }, fail);
    },

    stopSync() {
      stopSpaces?.();
      stopInvites?.();
      stopExpenses.forEach(stop => stop());
      stopSpaces = stopInvites = null;
      stopExpenses.clear();
    },

    // Vuelve a leer los espacios y sus gastos sin vaciar la pantalla, para ver los avisos nuevos.
    async refresh() {
      const user = me();
      if (!user) return;
      await attempt(m => (this.error = m), 'No se pudieron cargar los espacios', async () => {
        const [mine, invited] = await Promise.all([spacesService.listMine(user.id), spacesService.listInvites(user.member.email)]);
        this.spaces = mine;
        this.invites = invited.filter(s => !s.memberIds.includes(user.id));
        await Promise.all(mine.map(s => this.loadExpenses(s.id)));
      });
    },

    async create(name: string, look: SpaceLook) {
      const user = me();
      if (!user) return;
      const space = await attempt(m => (this.error = m), 'No se pudo crear el espacio', () => spacesService.create(name, user.id, user.member, look));
      if (space) this.spaces = [...this.spaces, space];
      return space;
    },

    async setLook(spaceId: string, look: SpaceLook) {
      const space = this.byId(spaceId);
      const ok = await attempt(m => (this.error = m), 'No se pudo guardar el diseño', async () => {
        await spacesService.setLook(spaceId, look);
        return true;
      });
      if (ok && space) Object.assign(space, look);
      return !!ok;
    },

    async leave(space: Space) {
      const user = me();
      if (!user) return false;
      const ok = await attempt(m => (this.error = m), 'No se pudo salir del espacio', async () => {
        await spacesService.leave(space, user.id);
        return true;
      });
      if (ok) this.spaces = this.spaces.filter(s => s.id !== space.id);
      return !!ok;
    },

    async removeSpace(spaceId: string) {
      const ok = await attempt(m => (this.error = m), 'No se pudo eliminar el espacio', async () => {
        await spacesService.remove(spaceId);
        return true;
      });
      if (ok) {
        this.spaces = this.spaces.filter(s => s.id !== spaceId);
        delete this.expenses[spaceId];
      }
      return !!ok;
    },

    async invite(spaceId: string, email: string) {
      const space = this.byId(spaceId);
      if (!space) return false;
      const clean = email.trim().toLowerCase();
      const ok = await attempt(m => (this.error = m), 'No se pudo enviar la invitación', async () => {
        await spacesService.invite(spaceId, clean);
        return true;
      });
      if (ok && !space.invitedEmails.includes(clean)) space.invitedEmails = [...space.invitedEmails, clean];
      return !!ok;
    },

    async cancelInvite(spaceId: string, email: string) {
      const space = this.byId(spaceId);
      const ok = await attempt(m => (this.error = m), 'No se pudo cancelar la invitación', async () => {
        await spacesService.cancelInvite(spaceId, email);
        return true;
      });
      if (ok && space) space.invitedEmails = space.invitedEmails.filter(e => e !== email);
      return !!ok;
    },

    async accept(space: Space) {
      const user = me();
      if (!user) return false;
      const ok = await attempt(m => (this.error = m), 'No se pudo aceptar la invitación', async () => {
        await spacesService.accept(space.id, user.id, user.member);
        return true;
      });
      if (ok) await this.load();
      return !!ok;
    },

    async decline(space: Space) {
      const user = me();
      if (!user) return false;
      const ok = await attempt(m => (this.error = m), 'No se pudo rechazar la invitación', async () => {
        await spacesService.decline(space.id, user.member.email);
        return true;
      });
      if (ok) this.invites = this.invites.filter(s => s.id !== space.id);
      return !!ok;
    },

    async loadExpenses(spaceId: string) {
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar los gastos', () => spacesService.listExpenses(spaceId));
      if (list) this.expenses[spaceId] = list.sort((a, b) => b.date.localeCompare(a.date));
    },

    async addExpense(spaceId: string, expense: Omit<SharedExpense, 'id'>) {
      const created = await attempt(m => (this.error = m), 'No se pudo guardar el gasto', () => spacesService.addExpense(spaceId, expense));
      // El listener en directo puede haber entregado ya el documento antes de que termine la escritura.
      if (created) this.expenses[spaceId] = [created, ...(this.expenses[spaceId] ?? []).filter(e => e.id !== created.id)].sort((a, b) => b.date.localeCompare(a.date));
      return created;
    },

    async updateExpense(spaceId: string, expense: SharedExpense) {
      const ok = await attempt(m => (this.error = m), 'No se pudo actualizar el gasto', async () => {
        await spacesService.updateExpense(spaceId, expense);
        return true;
      });
      if (ok) this.expenses[spaceId] = (this.expenses[spaceId] ?? []).map(e => (e.id === expense.id ? expense : e));
      return !!ok;
    },

    async removeExpense(spaceId: string, id: string) {
      const ok = await attempt(m => (this.error = m), 'No se pudo borrar el gasto', async () => {
        await spacesService.removeExpense(spaceId, id);
        return true;
      });
      if (ok) this.expenses[spaceId] = (this.expenses[spaceId] ?? []).filter(e => e.id !== id);
      return !!ok;
    }
  }
});
