import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  usersApi,
  type CoachInfo,
  type PlayerInfo,
  type ParentFullInfo,
  type GroupInfo,
  type UpdateCoachRequest,
  type UpdatePlayerRequest,
  type UpdateParentRequest,
} from '../../api/users';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EditUserModal } from '../../components/EditUserModal';
import { EmptyState, emptyStateIcons } from '../../components/EmptyState';
import { useI18n } from '../../contexts/I18nContext';

type TabType = 'coaches' | 'players' | 'parents';

export function UserListPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>('coaches');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [coaches, setCoaches] = useState<CoachInfo[]>([]);
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
  const [parents, setParents] = useState<ParentFullInfo[]>([]);
  const [groups, setGroups] = useState<GroupInfo[]>([]);

  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    type: TabType;
    id: string;
    name: string;
  }>({ isOpen: false, type: 'coaches', id: '', name: '' });

  const [linkChildModal, setLinkChildModal] = useState<{
    isOpen: boolean;
    parent: ParentFullInfo | null;
  }>({ isOpen: false, parent: null });

  const [reassignDialog, setReassignDialog] = useState<{
    isOpen: boolean;
    playerId: string;
    playerName: string;
    currentParentName: string;
  }>({ isOpen: false, playerId: '', playerName: '', currentParentName: '' });

  const [editModal, setEditModal] = useState<{
    isOpen: boolean;
    type: TabType;
    user: CoachInfo | PlayerInfo | ParentFullInfo | null;
  }>({ isOpen: false, type: 'coaches', user: null });

  const [modalFilterName, setModalFilterName] = useState('');
  const [modalFilterYear, setModalFilterYear] = useState('');
  const [modalFilterGroupId, setModalFilterGroupId] = useState('');
  const [modalFilterNoParent, setModalFilterNoParent] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async (tab: TabType) => {
    setIsLoading(true);
    setError('');
    try {
      if (tab === 'coaches') {
        const data = await usersApi.getCoaches();
        setCoaches(data);
      } else if (tab === 'players') {
        const data = await usersApi.getPlayers();
        setPlayers(data);
      } else {
        const data = await usersApi.getParents();
        setParents(data);
      }
    } catch {
      setError(t('userList.errors.loadFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(activeTab);
  }, [activeTab, t]);

  const handleDelete = async () => {
    try {
      if (deleteDialog.type === 'coaches') {
        await usersApi.deleteCoach(deleteDialog.id);
        setCoaches((prev) => prev.filter((c) => c.id !== deleteDialog.id));
      } else if (deleteDialog.type === 'players') {
        await usersApi.deletePlayer(deleteDialog.id);
        setPlayers((prev) => prev.filter((p) => p.id !== deleteDialog.id));
      } else {
        await usersApi.deleteParent(deleteDialog.id);
        setParents((prev) => prev.filter((p) => p.id !== deleteDialog.id));
      }
      setDeleteDialog((prev) => ({ ...prev, isOpen: false }));
    } catch {
      setError(t('userList.errors.deleteFailed'));
      setDeleteDialog((prev) => ({ ...prev, isOpen: false }));
    }
  };

  const openDeleteDialog = (type: TabType, id: string, name: string) => {
    setDeleteDialog({ isOpen: true, type, id, name });
  };

  const openEditModal = (type: TabType, user: CoachInfo | PlayerInfo | ParentFullInfo) => {
    setEditModal({ isOpen: true, type, user });
  };

  const handleEditSave = async (data: UpdateCoachRequest | UpdatePlayerRequest | UpdateParentRequest) => {
    if (!editModal.user) return;

    if (editModal.type === 'coaches') {
      const updated = await usersApi.updateCoach(editModal.user.id, data as UpdateCoachRequest);
      setCoaches((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } else if (editModal.type === 'players') {
      const updated = await usersApi.updatePlayer(editModal.user.id, data as UpdatePlayerRequest);
      setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } else {
      const updated = await usersApi.updateParent(editModal.user.id, data as UpdateParentRequest);
      setParents((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    }
  };

  const openLinkChildModal = async (parent: ParentFullInfo) => {
    if (players.length === 0) {
      try {
        const [playersData, groupsData] = await Promise.all([
          usersApi.getPlayers(),
          usersApi.getGroups(),
        ]);
        setPlayers(playersData);
        setGroups(groupsData);
      } catch {
        setError('Failed to load players');
        return;
      }
    }
    setModalFilterName('');
    setModalFilterYear('');
    setModalFilterGroupId('');
    setModalFilterNoParent(false);
    setLinkChildModal({ isOpen: true, parent });
  };

  const closeLinkChildModal = () => {
    setLinkChildModal({ isOpen: false, parent: null });
  };

  const handlePlayerClick = (player: PlayerInfo) => {
    if (player.parent && player.parent.id !== linkChildModal.parent?.id) {
      setReassignDialog({
        isOpen: true,
        playerId: player.id,
        playerName: `${player.firstName} ${player.lastName}`,
        currentParentName: `${player.parent.firstName} ${player.parent.lastName}`,
      });
      return;
    }
    handleLinkChild(player.id);
  };

  const handleLinkChild = async (playerId: string) => {
    if (!linkChildModal.parent) return;
    try {
      const updatedParent = await usersApi.linkChildToParent(linkChildModal.parent.id, playerId);
      setParents((prev) =>
        prev.map((p) => (p.id === updatedParent.id ? updatedParent : p))
      );
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === playerId
            ? { ...p, parent: { id: updatedParent.id, firstName: updatedParent.firstName, lastName: updatedParent.lastName } }
            : p
        )
      );
      closeLinkChildModal();
    } catch {
      setError('Failed to link child to parent');
    }
  };

  const handleConfirmReassign = async () => {
    await handleLinkChild(reassignDialog.playerId);
    setReassignDialog({ isOpen: false, playerId: '', playerName: '', currentParentName: '' });
  };

  const handleUnlinkChild = async (parentId: string, playerId: string) => {
    try {
      const updatedParent = await usersApi.unlinkChildFromParent(parentId, playerId);
      setParents((prev) =>
        prev.map((p) => (p.id === updatedParent.id ? updatedParent : p))
      );
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, parent: null } : p))
      );
    } catch {
      setError(t('userList.errors.unlinkFailed'));
    }
  };

  const birthYears = useMemo(() => {
    const years = new Set<number>();
    players.forEach((p) => {
      const year = new Date(p.dateOfBirth).getFullYear();
      if (!isNaN(year)) years.add(year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [players]);

  const modalFilteredPlayers = useMemo(() => {
    if (!linkChildModal.parent) return [];
    const linkedChildIds = linkChildModal.parent.children.map((c) => c.id);

    return players.filter((player) => {
      if (linkedChildIds.includes(player.id)) return false;

      const fullName = `${player.firstName} ${player.lastName}`.toLowerCase();
      const matchesName = !modalFilterName || fullName.includes(modalFilterName.toLowerCase());
      const playerYear = new Date(player.dateOfBirth).getFullYear().toString();
      const matchesYear = !modalFilterYear || playerYear === modalFilterYear;
      const matchesGroup = !modalFilterGroupId || player.group?.id === modalFilterGroupId;
      const matchesNoParent = !modalFilterNoParent || !player.parent;
      return matchesName && matchesYear && matchesGroup && matchesNoParent;
    });
  }, [players, linkChildModal.parent, modalFilterName, modalFilterYear, modalFilterGroupId, modalFilterNoParent]);

  const tabLabels: Record<TabType, string> = {
    coaches: t('userList.tabs.coaches'),
    players: t('userList.tabs.players'),
    parents: t('userList.tabs.parents'),
  };

  const filterByName = <T extends { firstName: string; lastName: string }>(items: T[]) => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase();
    return items.filter(
      (item) =>
        item.firstName.toLowerCase().includes(query) ||
        item.lastName.toLowerCase().includes(query) ||
        `${item.firstName} ${item.lastName}`.toLowerCase().includes(query)
    );
  };

  const filteredCoaches = filterByName(coaches);
  const filteredPlayers = filterByName(players);
  const filteredParents = filterByName(parents);

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-950">
      <header className="bg-white dark:bg-gray-900 shadow">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">{t('userList.title')}</h1>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/admin/users')}
              className="text-green-600 dark:text-green-400 hover:text-green-700 font-medium"
            >
              + {t('userList.actions.createUser')}
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              {t('userList.actions.backToDashboard')}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <div className="flex">
              {(['coaches', 'players', 'parents'] as TabType[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-6 py-4 text-sm font-medium transition-all duration-200 ${
                    activeTab === tab
                      ? 'border-b-2 border-green-600 text-green-600 dark:text-green-400'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 border-b-2 border-transparent'
                  }`}
                >
                  {tabLabels[tab]}
                  <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-gray-950">
                    {tab === 'coaches'
                      ? filteredCoaches.length
                      : tab === 'players'
                        ? filteredPlayers.length
                        : filteredParents.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder={t('userList.search.placeholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 dark:bg-gray-800 dark:text-gray-100"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="m-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-gray-700 text-red-700 dark:text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {activeTab === 'coaches' &&
                (filteredCoaches.length === 0 ? (
                  coaches.length === 0 ? (
                    <EmptyState
                      icon={emptyStateIcons.users}
                      title={t('userList.empty.coaches.noneTitle')}
                      description={t('userList.empty.coaches.noneDescription')}
                      action={{ label: t('userList.empty.coaches.actionLabel'), to: '/admin/users' }}
                    />
                  ) : (
                    <EmptyState
                      icon={emptyStateIcons.search}
                      title={t('userList.empty.coaches.noResultsTitle')}
                      description={t('userList.empty.coaches.noResultsDescription')}
                      compact
                    />
                  )
                ) : (
                  filteredCoaches.map((coach) => (
                    <div key={coach.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center select-none">
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              {coach.firstName[0]}{coach.lastName[0]}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-gray-100">
                              {coach.firstName} {coach.lastName}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{coach.user.email}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right text-sm">
                          <p className="text-gray-600 dark:text-gray-400">
                            {t('userList.coaches.license', { license: coach.licenseLevel })}
                          </p>
                          <p className="text-gray-500 dark:text-gray-400">
                            {t('userList.coaches.experience', { years: coach.experienceYears })}
                          </p>
                        </div>
                        <button
                          onClick={() => openEditModal('coaches', coach)}
                          className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                          title={t('userList.actions.editCoach')}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => openDeleteDialog('coaches', coach.id, `${coach.firstName} ${coach.lastName}`)}
                          className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title={t('userList.actions.deleteCoach')}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))
                ))}

              {activeTab === 'players' &&
                (filteredPlayers.length === 0 ? (
                  players.length === 0 ? (
                    <EmptyState
                      icon={emptyStateIcons.users}
                      title={t('userList.empty.players.noneTitle')}
                      description={t('userList.empty.players.noneDescription')}
                      action={{ label: t('userList.empty.players.actionLabel'), to: '/admin/users' }}
                    />
                  ) : (
                    <EmptyState
                      icon={emptyStateIcons.search}
                      title={t('userList.empty.players.noResultsTitle')}
                      description={t('userList.empty.players.noResultsDescription')}
                      compact
                    />
                  )
                ) : (
                  filteredPlayers.map((player) => (
                    <div key={player.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center select-none">
                            <span className="text-green-600 dark:text-green-400 font-medium">
                              {player.firstName[0]}{player.lastName[0]}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-gray-100">
                              {player.firstName} {player.lastName}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{player.user.email}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right text-sm">
                          <p className="text-gray-600 dark:text-gray-400">{player.position}</p>
                          <p className="text-gray-500 dark:text-gray-400">
                            {new Date(player.dateOfBirth).getFullYear()}
                            {player.group && ` | ${player.group.name}`}
                          </p>
                        </div>
                        <button
                          onClick={() => openEditModal('players', player)}
                          className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                          title={t('userList.actions.editPlayer')}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => openDeleteDialog('players', player.id, `${player.firstName} ${player.lastName}`)}
                          className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title={t('userList.actions.deletePlayer')}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))
                ))}

              {activeTab === 'parents' &&
                (filteredParents.length === 0 ? (
                  parents.length === 0 ? (
                    <EmptyState
                      icon={emptyStateIcons.users}
                      title={t('userList.empty.parents.noneTitle')}
                      description={t('userList.empty.parents.noneDescription')}
                      action={{ label: t('userList.empty.parents.actionLabel'), to: '/admin/users' }}
                    />
                  ) : (
                    <EmptyState
                      icon={emptyStateIcons.search}
                      title={t('userList.empty.parents.noResultsTitle')}
                      description={t('userList.empty.parents.noResultsDescription')}
                      compact
                    />
                  )
                ) : (
                  filteredParents.map((parent) => (
                    <div key={parent.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center select-none">
                              <span className="text-orange-600 dark:text-orange-400 font-medium">
                                {parent.firstName[0]}{parent.lastName[0]}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 dark:text-gray-100">
                                {parent.firstName} {parent.lastName}
                              </p>
                              <p className="text-sm text-gray-500 dark:text-gray-400">{parent.user.email}</p>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openLinkChildModal(parent)}
                            className="p-2 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-lg transition-colors"
                            title={t('userList.actions.linkChild')}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                            </svg>
                          </button>
                          <button
                            onClick={() => openEditModal('parents', parent)}
                            className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                            title={t('userList.actions.editParent')}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => openDeleteDialog('parents', parent.id, `${parent.firstName} ${parent.lastName}`)}
                            className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title={t('userList.actions.deleteParent')}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      {parent.children.length > 0 && (
                        <div className="mt-3 ml-13 pl-10 border-l-2 border-gray-100 dark:border-gray-800">
                          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                            {t('userList.parents.linkedChildren')}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {parent.children.map((child) => (
                              <span
                                key={child.id}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-sm rounded-full"
                              >
                                {child.firstName} {child.lastName}
                                <button
                                  onClick={() => handleUnlinkChild(parent.id, child.id)}
                                  className="ml-1 p-0.5 hover:bg-green-100 dark:hover:bg-green-900/50 rounded-full"
                                  title={t('userList.actions.unlinkChild')}
                                >
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ))}
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title={t('userList.delete.title')}
        message={t('userList.delete.message', { name: deleteDialog.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteDialog((prev) => ({ ...prev, isOpen: false }))}
      />

      {linkChildModal.isOpen && linkChildModal.parent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-lg w-full mx-4 max-h-[85vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-100">
                {t('userList.linkChild.title', {
                  name: `${linkChildModal.parent.firstName} ${linkChildModal.parent.lastName}`,
                })}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {t('userList.linkChild.subtitle')}
              </p>
            </div>

            <div className="p-4 border-b border-gray-200 dark:border-gray-700 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder={t('userList.search.placeholder')}
                  value={modalFilterName}
                  onChange={(e) => setModalFilterName(e.target.value)}
                  className="col-span-3 sm:col-span-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm dark:bg-gray-800 dark:text-gray-100"
                />
                <select
                  value={modalFilterYear}
                  onChange={(e) => setModalFilterYear(e.target.value)}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm dark:bg-gray-800 dark:text-gray-100"
                >
                  <option value="">{t('userList.linkChild.allYears')}</option>
                  {birthYears.map((year) => (
                    <option key={year} value={year.toString()}>
                      {year}
                    </option>
                  ))}
                </select>
                <select
                  value={modalFilterGroupId}
                  onChange={(e) => setModalFilterGroupId(e.target.value)}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm dark:bg-gray-800 dark:text-gray-100"
                >
                  <option value="">{t('userList.linkChild.allGroups')}</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modalFilterNoParent}
                  onChange={(e) => setModalFilterNoParent(e.target.checked)}
                  className="w-4 h-4 text-green-600 border-gray-300 dark:border-gray-600 rounded focus:ring-green-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {t('userList.linkChild.onlyWithoutParent')}
                </span>
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {modalFilteredPlayers.length === 0 ? (
                <div className="py-8 text-center text-gray-500 dark:text-gray-400">
                  {t('userList.linkChild.empty')}
                </div>
              ) : (
                <div className="space-y-2">
                  {modalFilteredPlayers.map((player) => (
                    <button
                      key={player.id}
                      onClick={() => handlePlayerClick(player)}
                      className={`w-full p-3 flex items-center gap-3 rounded-lg transition-colors text-left ${
                        player.parent
                          ? 'bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-700'
                          : 'bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center select-none">
                        <span className="text-green-600 dark:text-green-400 font-medium">
                          {player.firstName[0]}{player.lastName[0]}
                        </span>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900 dark:text-gray-100">
                            {player.firstName} {player.lastName}
                          </p>
                          {player.parent && (
                            <span className="px-2 py-0.5 text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded">
                              {t('userList.linkChild.hasParent')}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {player.position} | {new Date(player.dateOfBirth).getFullYear()}
                          {player.group && ` | ${player.group.name}`}
                        </p>
                        {player.parent && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                            {t('userList.linkChild.currentParent', {
                              name: `${player.parent.firstName} ${player.parent.lastName}`,
                            })}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={closeLinkChildModal}
                className="w-full px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={reassignDialog.isOpen}
        title={t('userList.reassign.title')}
        message={t('userList.reassign.message', {
          player: reassignDialog.playerName,
          parent: reassignDialog.currentParentName,
        })}
        confirmLabel={t('userList.reassign.confirm')}
        cancelLabel={t('common.cancel')}
        variant="warning"
        onConfirm={handleConfirmReassign}
        onCancel={() => setReassignDialog({ isOpen: false, playerId: '', playerName: '', currentParentName: '' })}
      />

      <EditUserModal
        isOpen={editModal.isOpen}
        userType={editModal.type === 'coaches' ? 'coach' : editModal.type === 'players' ? 'player' : 'parent'}
        user={editModal.user}
        onSave={handleEditSave}
        onClose={() => setEditModal({ isOpen: false, type: 'coaches', user: null })}
      />
    </div>
  );
}
