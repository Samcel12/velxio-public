import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { getClassrooms, createClassroom, deleteClassroom } from '../services/classroomService';
import type { ClassroomResponse, ClassroomDetailResponse, ClassroomCreate, ClassroomEnrollmentResponse } from '../types/classroom';
import { CollaborationIndicatorReal } from '../components/layout/CollaborationStatusReal';
import { GroupManagement } from '../components/classroom/GroupManagement';

type Tab = 'overview' | 'students' | 'exercises' | 'groups' | 'settings';

interface TeacherDashboardPageProps {
  classroomId?: string;
}

export const TeacherDashboardPage: React.FC<TeacherDashboardPageProps> = ({ classroomId: propsClassroomId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ classroomId: string }>();
  const { user, logout } = useAuthStore();
  const classroomId = propsClassroomId || params.classroomId;

  const [classrooms, setClassrooms] = useState<ClassroomResponse[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomDetailResponse | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newClassroomName, setNewClassroomName] = useState('');
  const [newClassroomDescription, setNewClassroomDescription] = useState('');

  useEffect(() => {
    loadClassrooms();
  }, []);

  useEffect(() => {
    if (classroomId) {
      loadClassroomDetail(classroomId);
    } else {
      setSelectedClassroom(null);
    }
  }, [classroomId]);

  const loadClassrooms = async () => {
    setLoading(true);
    try {
      const data = await getClassrooms();
      setClassrooms(data);
    } catch (err) {
      setError(t('teacher.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const loadClassroomDetail = async (id: string) => {
    setLoading(true);
    try {
      const data = await getClassroom(id);
      setSelectedClassroom(data);
    } catch (err) {
      setError(t('teacher.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassroomName.trim()) return;

    try {
      const classroom = await createClassroom({
        name: newClassroomName.trim(),
        description: newClassroomDescription.trim(),
      });
      setClassrooms(prev => [classroom, ...prev]);
      setShowCreateModal(false);
      setNewClassroomName('');
      setNewClassroomDescription('');
      navigate(`/teacher/${classroom.id}`);
    } catch (err) {
      setError(t('teacher.createError'));
    }
  };

  const handleDeleteClassroom = async (id: string) => {
    if (!window.confirm(t('teacher.deleteConfirm'))) return;

    try {
      await deleteClassroom(id);
      setClassrooms(prev => prev.filter(c => c.id !== id));
      if (selectedClassroom?.id === id) {
        setSelectedClassroom(null);
        navigate('/teacher');
      }
    } catch (err) {
      setError(t('teacher.deleteError'));
    }
  };

  const handleJoinClassroom = () => {
    const code = window.prompt(t('teacher.joinPrompt'));
    if (!code) return;

    navigate(`/teacher/join/${code}`);
  };

  if (!user || user.role !== 'teacher') {
    return (
      <div style={styles.unauthorized}>
        <h2>{t('teacher.unauthorized')}</h2>
        <p>{t('teacher.unauthorizedDesc')}</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.title}>{t('teacher.dashboard')}</h1>
        </div>
        <div style={styles.headerRight}>
          <CollaborationIndicatorReal />
          <button onClick={handleJoinClassroom} style={styles.joinButton}>
            {t('teacher.joinClassroom')}
          </button>
          <button onClick={() => setShowCreateModal(true)} style={styles.createButton}>
            {t('teacher.createClassroom')}
          </button>
          <button onClick={() => logout()} style={styles.logoutButton}>
            {t('teacher.logout')}
          </button>
        </div>
      </header>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {!classroomId && classrooms.length === 0 && !loading ? (
        <div style={styles.emptyState}>
          <h3>{t('teacher.noClassrooms')}</h3>
          <p>{t('teacher.noClassroomsDesc')}</p>
          <button onClick={() => setShowCreateModal(true)} style={styles.createButtonLarge}>
            {t('teacher.createFirstClassroom')}
          </button>
        </div>
      ) : (
        <>
          {!classroomId && (
            <div style={styles.classroomList}>
              {classrooms.map(classroom => (
                <div key={classroom.id} style={styles.classroomCard} onClick={() => navigate(`/teacher/${classroom.id}`)}>
                  <div style={styles.cardHeader}>
                    <h3 style={styles.cardTitle}>{classroom.name}</h3>
                    <span style={styles.codeBadge}>{t('teacher.code')}: {classroom.code}</span>
                  </div>
                  <p style={styles.cardDescription}>{classroom.description || t('teacher.noDescription')}</p>
                  <div style={styles.cardMeta}>
                    <span>{t('teacher.students')}: {classroom.enrollment_count}</span>
                    <span>{t('teacher.exercises')}: {classroom.exercise_count}</span>
                  </div>
                  <div style={styles.cardActions}>
                    <button onClick={(e) => { e.stopPropagation(); navigate(`/teacher/${classroom.id}`); }} style={styles.actionButton}>
                      {t('teacher.open')}
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteClassroom(classroom.id); }} style={styles.deleteButton}>
                      {t('teacher.delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {classroomId && selectedClassroom && (
            <div style={styles.classroomDetail}>
              <div style={styles.detailHeader}>
                <div>
                  <h2 style={styles.detailTitle}>{selectedClassroom.name}</h2>
                  <p style={styles.detailMeta}>{t('teacher.code')}: {selectedClassroom.code} | {t('teacher.students')}: {selectedClassroom.enrollments.filter(e => e.status === 'active').length} | {t('teacher.exercises')}: {selectedClassroom.exercises.length}</p>
                </div>
                <button onClick={() => navigate('/teacher')} style={styles.backButton}>
                  {t('teacher.back')}
                </button>
              </div>

              <div style={styles.tabs}>
                {(['overview', 'students', 'exercises', 'groups', 'settings'] as Tab[]).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    style={{
                      ...styles.tab,
                      ...(activeTab === tab ? styles.tabActive : {}),
                    }}
                  >
                    {t(`teacher.tabs.${tab}`)}
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div style={styles.tabContent}>
                  <div style={styles.statsGrid}>
                    <div style={styles.statCard}>
                      <h4>{t('teacher.stats.students')}</h4>
                      <p style={styles.statNumber}>{selectedClassroom.enrollments.filter(e => e.status === 'active').length}</p>
                    </div>
                    <div style={styles.statCard}>
                      <h4>{t('teacher.stats.exercises')}</h4>
                      <p style={styles.statNumber}>{selectedClassroom.exercises.length}</p>
                    </div>
                    <div style={styles.statCard}>
                      <h4>{t('teacher.stats.groups')}</h4>
                      <p style={styles.statNumber}>{selectedClassroom.groups.length}</p>
                    </div>
                    <div style={styles.statCard}>
                      <h4>{t('teacher.stats.pending')}</h4>
                      <p style={styles.statNumber}>{selectedClassroom.enrollments.filter(e => e.status === 'pending').length}</p>
                    </div>
                  </div>

                  <div style={styles.section}>
                    <h3>{t('teacher.recentExercises')}</h3>
                    {selectedClassroom.exercises.length === 0 ? (
                      <p style={styles.empty}>{t('teacher.noExercises')}</p>
                    ) : (
                      <div style={styles.exerciseList}>
                        {selectedClassroom.exercises.slice(0, 5).map(ex => (
                          <div key={ex.id} style={styles.exerciseItem}>
                            <span style={styles.exerciseTitle}>{ex.title}</span>
                            <span style={{ ...styles.statusBadge, background: ex.status === 'published' ? '#4ade80' : ex.status === 'draft' ? '#f59e0b' : '#6b7280' }}>
                              {ex.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'students' && (
                <div style={styles.tabContent}>
                  <div style={styles.tableContainer}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th>{t('teacher.student.name')}</th>
                          <th>{t('teacher.student.email')}</th>
                          <th>{t('teacher.student.role')}</th>
                          <th>{t('teacher.student.status')}</th>
                          <th>{t('teacher.student.joined')}</th>
                          <th>{t('teacher.student.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedClassroom.enrollments.map(enrollment => (
                          <tr key={enrollment.id}>
                            <td>{enrollment.user_username}</td>
                            <td>{enrollment.user_email}</td>
                            <td>
                              <select
                                value={enrollment.role}
                                onChange={(e) => updateEnrollment(selectedClassroom.id, enrollment.id, { role: e.target.value as any })}
                                style={styles.roleSelect}
                              >
                                <option value="student">{t('teacher.role.student')}</option>
                                <option value="ta">{t('teacher.role.ta')}</option>
                                <option value="teacher">{t('teacher.role.teacher')}</option>
                              </select>
                            </td>
                            <td>
                              <span style={{
                                ...styles.statusBadge,
                                background: enrollment.status === 'active' ? '#4ade80' : enrollment.status === 'pending' ? '#f59e0b' : '#6b7280'
                              }}>
                                {t(`teacher.enrollmentStatus.${enrollment.status}`)}
                              </span>
                            </td>
                            <td>{enrollment.enrolled_at ? new Date(enrollment.enrolled_at).toLocaleDateString() : '-'}</td>
                            <td>
                              <button onClick={() => removeEnrollment(selectedClassroom.id, enrollment.id)} style={styles.deleteButtonSmall}>
                                {t('teacher.remove')}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'exercises' && (
                <div style={styles.tabContent}>
                  <div style={styles.sectionHeader}>
                    <h3>{t('teacher.exercises')}</h3>
                    <button onClick={() => navigate(`/teacher/${classroomId}/exercises/new`)} style={styles.createButton}>
                      {t('teacher.createExercise')}
                    </button>
                  </div>
                  <div style={styles.tableContainer}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th>{t('teacher.exercise.title')}</th>
                          <th>{t('teacher.exercise.type')}</th>
                          <th>{t('teacher.exercise.status')}</th>
                          <th>{t('teacher.exercise.dueDate')}</th>
                          <th>{t('teacher.exercise.submissions')}</th>
                          <th>{t('teacher.exercise.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedClassroom.exercises.map(ex => (
                          <tr key={ex.id}>
                            <td>{ex.title}</td>
                            <td>{ex.type}</td>
                            <td>
                              <span style={{
                                ...styles.statusBadge,
                                background: ex.status === 'published' ? '#4ade80' : ex.status === 'draft' ? '#f59e0b' : '#6b7280'
                              }}>
                                {ex.status}
                              </span>
                            </td>
                            <td>{ex.due_date ? new Date(ex.due_date).toLocaleDateString() : '-'}</td>
                            <td>{ex.submission_count}</td>
                            <td>
                              <button onClick={() => navigate(`/teacher/${classroomId}/exercises/${ex.id}`)} style={styles.actionButtonSmall}>
                                {t('teacher.edit')}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'groups' && (
                <div style={styles.tabContent}>
                  <GroupManagement
                    classroomId={classroomId}
                    enrollments={selectedClassroom.enrollments}
                    onGroupChange={() => loadClassroomDetail(classroomId)}
                  />
                </div>
              )}

              {activeTab === 'settings' && (
                <div style={styles.tabContent}>
                  <h3>{t('teacher.settings')}</h3>
                  <div style={styles.settingsForm}>
                    <div style={styles.formGroup}>
                      <label>{t('teacher.settings.name')}</label>
                      <input
                        type="text"
                        defaultValue={selectedClassroom.name}
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label>{t('teacher.settings.description')}</label>
                      <textarea
                        defaultValue={selectedClassroom.description || ''}
                        style={{ ...styles.input, minHeight: 100 }}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label>{t('teacher.settings.subject')}</label>
                      <input
                        type="text"
                        defaultValue={selectedClassroom.subject || ''}
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label>{t('teacher.settings.semester')}</label>
                      <input
                        type="text"
                        defaultValue={selectedClassroom.semester || ''}
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label>{t('teacher.settings.code')}</label>
                      <input
                        type="text"
                        value={selectedClassroom.code}
                        readOnly
                        style={{ ...styles.input, background: 'var(--wb-2)' }}
                      />
                    </div>
                    <div style={styles.dangerZone}>
                      <h4>{t('teacher.settings.dangerZone')}</h4>
                      <button onClick={() => handleDeleteClassroom(selectedClassroom.id)} style={styles.dangerButton}>
                        {t('teacher.deleteClassroom')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <div style={styles.modalOverlay} onClick={() => setShowCreateModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <h2>{t('teacher.createClassroom')}</h2>
            <form onSubmit={handleCreateClassroom} style={styles.modalForm}>
              <div style={styles.formGroup}>
                <label>{t('teacher.name')}</label>
                <input
                  type="text"
                  value={newClassroomName}
                  onChange={e => setNewClassroomName(e.target.value)}
                  placeholder={t('teacher.namePlaceholder')}
                  style={styles.input}
                  required
                  autoFocus
                />
              </div>
              <div style={styles.formGroup}>
                <label>{t('teacher.description')}</label>
                <textarea
                  value={newClassroomDescription}
                  onChange={e => setNewClassroomDescription(e.target.value)}
                  placeholder={t('teacher.descriptionPlaceholder')}
                  style={{ ...styles.input, minHeight: 100 }}
                />
              </div>
              <div style={styles.formGroup}>
                <label>{t('teacher.subject')}</label>
                <input
                  type="text"
                  placeholder={t('teacher.subjectPlaceholder')}
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label>{t('teacher.semester')}</label>
                <input
                  type="text"
                  placeholder={t('teacher.semesterPlaceholder')}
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
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.5rem',
    maxWidth: 1200,
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 700,
    color: 'var(--wb-12)',
  },
  joinButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-12)',
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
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
  logoutButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-10)',
    padding: '8px 16px',
    fontSize: 13,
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
  classroomList: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '1rem',
  },
  classroomCard: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.25rem',
    cursor: 'pointer',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '0.5rem',
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  codeBadge: {
    background: '#0e639c',
    color: 'var(--color-fg-on-action)',
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 10,
  },
  cardDescription: {
    margin: '0 0 0.75rem',
    fontSize: 13,
    color: 'var(--wb-10)',
    lineHeight: 1.5,
  },
  cardMeta: {
    display: 'flex',
    gap: '1rem',
    fontSize: 12,
    color: 'var(--wb-9)',
    marginBottom: '0.75rem',
  },
  cardActions: {
    display: 'flex',
    gap: '0.5rem',
  },
  actionButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 4,
    color: 'var(--color-fg-on-action)',
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  deleteButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    color: 'var(--wb-10)',
    padding: '6px 12px',
    fontSize: 12,
    cursor: 'pointer',
  },
  detailHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  detailTitle: {
    margin: '0 0 0.25rem',
    fontSize: 24,
    fontWeight: 700,
    color: 'var(--wb-12)',
  },
  detailMeta: {
    margin: 0,
    fontSize: 13,
    color: 'var(--wb-10)',
  },
  backButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-12)',
    padding: '8px 16px',
    fontSize: 13,
    cursor: 'pointer',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--wb-6)',
    paddingBottom: 4,
  },
  tab: {
    background: 'transparent',
    border: 'none',
    color: 'var(--wb-10)',
    padding: '8px 16px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 6,
  },
  tabActive: {
    color: '#0e639c',
    background: 'rgba(14,99,156,0.1)',
  },
  tabContent: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1rem',
    marginBottom: '2rem',
  },
  statCard: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 8,
    padding: '1.25rem',
    textAlign: 'center',
  },
  statNumber: {
    margin: '0.5rem 0 0',
    fontSize: 32,
    fontWeight: 700,
    color: '#0e639c',
  },
  section: {
    marginBottom: '2rem',
  },
  empty: {
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--wb-9)',
  },
  exerciseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  exerciseItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.75rem',
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
  },
  exerciseTitle: {
    fontWeight: 500,
    color: 'var(--wb-12)',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1rem',
  },
  tableContainer: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: 13,
  },
  roleSelect: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    padding: '4px 8px',
    fontSize: 12,
    color: 'var(--wb-12)',
  },
  deleteButtonSmall: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    color: 'var(--wb-10)',
    padding: '4px 8px',
    fontSize: 11,
    cursor: 'pointer',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
    gap: '1rem',
  },
  groupCard: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.25rem',
  },
  settingsForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    maxWidth: 500,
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
  dangerZone: {
    marginTop: '2rem',
    paddingTop: '1rem',
    borderTop: '1px solid var(--wb-6)',
  },
  dangerButton: {
    background: '#f44747',
    border: 'none',
    borderRadius: 6,
    color: 'white',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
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
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    marginTop: '1rem',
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
  actionButtonSmall: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 4,
    color: 'var(--color-fg-on-action)',
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
  },
  statusBadge: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--color-fg-on-action)',
    padding: '2px 8px',
    borderRadius: 10,
    textTransform: 'capitalize',
  },
  unauthorized: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    textAlign: 'center',
    color: 'var(--wb-10)',
  },
};