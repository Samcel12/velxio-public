import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  createGroup,
  getGroups,
  addGroupMember,
  removeGroupMember,
  assignExerciseToGroup,
  getExerciseGroups,
  unassignExerciseFromGroup,
  getExercises,
} from '../../services/classroomService';
import type { ClassroomGroupResponse, ClassroomGroupMemberResponse, ClassroomEnrollmentResponse, ExerciseResponse } from '../../types/classroom';

interface GroupManagementProps {
  classroomId: string;
  enrollments: ClassroomEnrollmentResponse[];
  onGroupChange?: () => void;
}

/**
 * GroupManagement — UI for teachers to create/manage student groups.
 * Will be called from TeacherDashboardPage.tsx (groups tab).
 * Reads/writes: ClassroomGroupResponse, ClassroomGroupMemberResponse, ClassroomEnrollmentResponse
 * User instruction: "passe à la phase 6 et fais moi un rapport en français une fois fini"
 */
export const GroupManagement: React.FC<GroupManagementProps> = ({
  classroomId,
  enrollments,
  onGroupChange,
}) => {
  const { t } = useTranslation();
  const [groups, setGroups] = useState<ClassroomGroupResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [newGroupMaxMembers, setNewGroupMaxMembers] = useState(4);
  const [selectedGroup, setSelectedGroup] = useState<ClassroomGroupResponse | null>(null);
  const [groupMembers, setGroupMembers] = useState<ClassroomGroupMemberResponse[]>([]);
  const [showGroupMembersModal, setShowGroupMembersModal] = useState(false);
  const [availableStudents, setAvailableStudents] = useState<ClassroomEnrollmentResponse[]>([]);
  const [studentToAdd, setStudentToAdd] = useState('');
  const [exercises, setExercises] = useState<ExerciseResponse[]>([]);
  const [groupAssignments, setGroupAssignments] = useState<Record<string, ExerciseResponse[]>>({});
  const [exerciseToAssign, setExerciseToAssign] = useState('');

  useEffect(() => {
    loadGroups();
  }, [classroomId]);

  useEffect(() => {
    if (selectedGroup) {
      const memberIds = new Set(groupMembers.map(m => m.user_id));
      const students = enrollments.filter(
        e => e.role === 'student' && e.status === 'active' && !memberIds.has(e.user_id)
      );
      setAvailableStudents(students);
    }
  }, [selectedGroup, groupMembers, enrollments]);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const [groupsData, exercisesData] = await Promise.all([
        getGroups(classroomId),
        getExercises(classroomId),
      ]);
      setGroups(groupsData);
      setExercises(exercisesData);
      // Load assignments for each group
      for (const group of groupsData) {
        try {
          const assignments = await getExerciseGroups(classroomId, group.id);
          setGroupAssignments(prev => ({ ...prev, [group.id]: assignments }));
        } catch (e) {
          // Ignore errors for individual groups
        }
      }
    } catch (err) {
      setError(t('teacher.groups.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const group = await createGroup(classroomId, {
        name: newGroupName.trim(),
        description: newGroupDescription.trim(),
        max_members: newGroupMaxMembers,
      });
      setGroups(prev => [...prev, group]);
      setShowCreateModal(false);
      setNewGroupName('');
      setNewGroupDescription('');
      setNewGroupMaxMembers(4);
      onGroupChange?.();
    } catch (err) {
      setError(t('teacher.groups.createError'));
    }
  };

  const handleOpenGroupMembers = async (group: ClassroomGroupResponse) => {
    setSelectedGroup(group);
    setGroupMembers([]);
    // Load assignments for this group
    try {
      const assignments = await getExerciseGroups(classroomId, group.id);
      setGroupAssignments(prev => ({ ...prev, [group.id]: assignments }));
    } catch (e) {
      // Ignore
    }
    setShowGroupMembersModal(true);
  };

  const handleAddMember = async () => {
    if (!studentToAdd || !selectedGroup) return;

    try {
      await addGroupMember(classroomId, selectedGroup.id, studentToAdd);
      setStudentToAdd('');
      onGroupChange?.();
    } catch (err) {
      setError(t('teacher.groups.addMemberError'));
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!selectedGroup) return;
    if (!window.confirm(t('teacher.groups.removeMemberConfirm'))) return;

    try {
      await removeGroupMember(classroomId, selectedGroup.id, userId);
      setGroupMembers(prev => prev.filter(m => m.user_id !== userId));
      onGroupChange?.();
    } catch (err) {
      setError(t('teacher.groups.removeMemberError'));
    }
  };

  const handleAssignExercise = async (groupId: string) => {
    if (!exerciseToAssign) return;
    try {
      await assignExerciseToGroup(classroomId, exerciseToAssign, groupId);
      const assignments = await getExerciseGroups(classroomId, groupId);
      setGroupAssignments(prev => ({ ...prev, [groupId]: assignments }));
      setExerciseToAssign('');
    } catch (err) {
      setError(t('teacher.groups.assignError'));
    }
  };

  const handleUnassignExercise = async (groupId: string, exerciseId: string) => {
    if (!window.confirm(t('teacher.groups.unassignConfirm'))) return;
    try {
      await unassignExerciseFromGroup(classroomId, exerciseId, groupId);
      const assignments = await getExerciseGroups(classroomId, groupId);
      setGroupAssignments(prev => ({ ...prev, [groupId]: assignments }));
    } catch (err) {
      setError(t('teacher.groups.unassignError'));
    }
  };

  if (loading) {
    return <div style={styles.loading}>{t('teacher.groups.loading')}</div>;
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>{t('teacher.groups.title')}</h3>
        <button onClick={() => setShowCreateModal(true)} style={styles.createButton}>
          {t('teacher.groups.create')}
        </button>
      </div>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {groups.length === 0 ? (
        <div style={styles.emptyState}>
          <p>{t('teacher.groups.empty')}</p>
          <button onClick={() => setShowCreateModal(true)} style={styles.createButtonLarge}>
            {t('teacher.groups.createFirst')}
          </button>
        </div>
      ) : (
        <div style={styles.groupsGrid}>
          {groups.map(group => (
            <div key={group.id} style={styles.groupCard}>
              <div style={styles.groupHeader}>
                <h4 style={styles.groupName}>{group.name}</h4>
                <span style={styles.memberBadge}>
                  {group.member_count}/{group.max_members}
                </span>
              </div>
              {group.description && <p style={styles.groupDescription}>{group.description}</p>}
              <div style={styles.groupActions}>
                <button
                  onClick={() => handleOpenGroupMembers(group)}
                  style={styles.manageButton}
                >
                  {t('teacher.groups.manage')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div style={styles.modalOverlay} onClick={() => setShowCreateModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <h2>{t('teacher.groups.create')}</h2>
            <form onSubmit={handleCreateGroup} style={styles.modalForm}>
              <div style={styles.formGroup}>
                <label>{t('teacher.groups.name')}</label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  placeholder={t('teacher.groups.namePlaceholder')}
                  style={styles.input}
                  required
                  autoFocus
                />
              </div>
              <div style={styles.formGroup}>
                <label>{t('teacher.groups.description')}</label>
                <textarea
                  value={newGroupDescription}
                  onChange={e => setNewGroupDescription(e.target.value)}
                  placeholder={t('teacher.groups.descriptionPlaceholder')}
                  style={{ ...styles.input, minHeight: 80 }}
                />
              </div>
              <div style={styles.formGroup}>
                <label>{t('teacher.groups.maxMembers')}</label>
                <input
                  type="number"
                  value={newGroupMaxMembers}
                  onChange={e => setNewGroupMaxMembers(parseInt(e.target.value) || 4)}
                  min="2"
                  max="20"
                  style={styles.input}
                />
              </div>
              <div style={styles.modalActions}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={styles.cancelButton}>
                  {t('common.cancel')}
                </button>
                <button type="submit" style={styles.submitButton}>
                  {t('teacher.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGroupMembersModal && selectedGroup && (
        <div style={styles.modalOverlay} onClick={() => { setShowGroupMembersModal(false); setSelectedGroup(null); }}>
          <div style={styles.modalLarge} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2>{t('teacher.groups.members')}: {selectedGroup.name}</h2>
              <button onClick={() => { setShowGroupMembersModal(false); setSelectedGroup(null); }} style={styles.closeButton}>
                ×
              </button>
            </div>
            <div style={styles.membersList}>
              {groupMembers.length === 0 ? (
                <p style={styles.emptyMembers}>{t('teacher.groups.noMembers')}</p>
              ) : (
                groupMembers.map(member => (
                  <div key={member.user_id} style={styles.memberItem}>
                    <span>{member.user_username}</span>
                    <button onClick={() => handleRemoveMember(member.user_id)} style={styles.removeButton}>
                      {t('teacher.groups.remove')}
                    </button>
                  </div>
                ))
              )}
            </div>
            {availableStudents.length > 0 && (
              <div style={styles.addMemberSection}>
                <h4>{t('teacher.groups.addMember')}</h4>
                <div style={styles.addMemberForm}>
                  <select
                    value={studentToAdd}
                    onChange={e => setStudentToAdd(e.target.value)}
                    style={styles.select}
                  >
                    <option value="">{t('teacher.groups.selectStudent')}</option>
                    {availableStudents.map(student => (
                      <option key={student.id} value={student.user_id}>
                        {student.user_username}
                      </option>
                    ))}
                  </select>
                  <button onClick={handleAddMember} style={styles.addButton} disabled={!studentToAdd}>
                    {t('teacher.groups.add')}
                  </button>
                </div>
              </div>
            )}

            {/* Exercise Assignments */}
            <div style={styles.assignmentSection}>
              <h4>{t('teacher.groups.assignedExercises')}</h4>
              {(groupAssignments[selectedGroup.id] || []).length === 0 ? (
                <p style={styles.emptyAssignments}>{t('teacher.groups.noAssignments')}</p>
              ) : (
                <div style={styles.assignmentsList}>
                  {(groupAssignments[selectedGroup.id] || []).map(exercise => (
                    <div key={exercise.id} style={styles.assignmentItem}>
                      <span style={styles.assignmentTitle}>{exercise.title}</span>
                      <span style={styles.assignmentType}>{exercise.type}</span>
                      <button
                        onClick={() => handleUnassignExercise(selectedGroup.id, exercise.id)}
                        style={styles.removeButton}
                      >
                        {t('teacher.groups.unassign')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div style={styles.assignExerciseForm}>
                <select
                  value={exerciseToAssign}
                  onChange={e => setExerciseToAssign(e.target.value)}
                  style={styles.select}
                >
                  <option value="">{t('teacher.groups.selectExercise')}</option>
                  {exercises.map(exercise => (
                    <option key={exercise.id} value={exercise.id}>
                      {exercise.title} ({exercise.type})
                    </option>
                  ))}
                </select>
                <button onClick={() => handleAssignExercise(selectedGroup.id)} style={styles.addButton} disabled={!exerciseToAssign}>
                  {t('teacher.groups.assign')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.5rem',
    maxWidth: 900,
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  title: {
    margin: 0,
    fontSize: 20,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  createButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  errorBanner: {
    background: 'var(--color-feedback-error-soft)',
    border: '1px solid var(--color-feedback-error-border)',
    borderRadius: 8,
    color: 'var(--color-feedback-error)',
    padding: '12px 16px',
    marginBottom: '1rem',
    fontSize: 13,
  },
  emptyState: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-9)',
  },
  createButtonLarge: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 8,
    color: 'var(--color-fg-on-action)',
    padding: '12px 24px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: '1rem',
  },
  groupsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '1rem',
  },
  groupCard: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.25rem',
  },
  groupHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '0.5rem',
  },
  groupName: {
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  memberBadge: {
    background: '#0e639c',
    color: 'var(--color-fg-on-action)',
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 10,
  },
  groupDescription: {
    margin: '0 0 1rem',
    fontSize: 13,
    color: 'var(--wb-10)',
    lineHeight: 1.5,
  },
  groupActions: {
    display: 'flex',
    gap: '0.5rem',
  },
  manageButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 4,
    color: 'var(--color-fg-on-action)',
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  loading: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-10)',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-7)',
    borderRadius: 8,
    padding: '1.75rem',
    width: 480,
    maxWidth: '90vw',
  },
  modalLarge: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-7)',
    borderRadius: 8,
    padding: '1.75rem',
    width: 600,
    maxWidth: '90vw',
    maxHeight: '80vh',
    overflow: 'auto',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  closeButton: {
    background: 'transparent',
    border: 'none',
    fontSize: 24,
    cursor: 'pointer',
    color: 'var(--wb-10)',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    marginTop: '1rem',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  input: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.5rem',
    marginTop: '0.5rem',
  },
  cancelButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-12)',
    padding: '10px 20px',
    fontSize: 13,
    cursor: 'pointer',
  },
  submitButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  membersList: {
    marginBottom: '1.5rem',
  },
  emptyMembers: {
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--wb-9)',
  },
  memberItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.75rem',
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
    marginBottom: '0.5rem',
  },
  removeButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    color: 'var(--wb-10)',
    padding: '4px 8px',
    fontSize: 11,
    cursor: 'pointer',
  },
  addMemberSection: {
    borderTop: '1px solid var(--wb-6)',
    paddingTop: '1.5rem',
  },
  addMemberForm: {
    display: 'flex',
    gap: '0.5rem',
    marginTop: '1rem',
  },
  select: {
    flex: 1,
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
  },
  addButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  assignmentSection: {
    borderTop: '1px solid var(--wb-6)',
    paddingTop: '1.5rem',
    marginTop: '1rem',
  },
  emptyAssignments: {
    textAlign: 'center',
    padding: '1rem',
    color: 'var(--wb-9)',
  },
  assignmentsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    marginBottom: '1rem',
  },
  assignmentItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.75rem',
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
  },
  assignmentTitle: {
    fontWeight: 500,
    color: 'var(--wb-12)',
    flex: 1,
  },
  assignmentType: {
    fontSize: 11,
    color: 'var(--wb-9)',
    background: 'var(--wb-3)',
    padding: '2px 8px',
    borderRadius: 4,
    marginRight: '0.5rem',
  },
  assignExerciseForm: {
    display: 'flex',
    gap: '0.5rem',
    marginTop: '1rem',
  },
};