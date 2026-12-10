import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { getClassrooms, getClassroom, joinClassroomWithCode } from '../services/classroomService';
import type { ClassroomResponse, ClassroomDetailResponse, ClassroomEnrollmentResponse } from '../types/classroom';
import { CollaborationIndicatorReal } from '../components/layout/CollaborationStatusReal';
import { GroupManagement } from '../components/classroom/GroupManagement';

type StudentTab = 'myclasses' | 'myexercises' | 'mysubmissions' | 'mygroups';

interface StudentDashboardPageProps {
  classroomId?: string;
}

export const StudentDashboardPage: React.FC<StudentDashboardPageProps> = ({ classroomId: propsClassroomId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ classroomId: string }>();
  const { user, logout } = useAuthStore();
  const classroomId = propsClassroomId || params.classroomId;

  const [classrooms, setClassrooms] = useState<ClassroomResponse[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomDetailResponse | null>(null);
  const [activeTab, setActiveTab] = useState<StudentTab>('myclasses');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');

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
      setError(t('student.loadError'));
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
      setError(t('student.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleJoinClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    try {
      await joinClassroomWithCode(classroomId!, joinCode.trim());
      setShowJoinModal(false);
      setJoinCode('');
      await loadClassrooms();
    } catch (err) {
      setError(t('student.joinError'));
    }
  };

  if (!user || user.role !== 'student') {
    return (
      <div style={styles.unauthorized}>
        <h2>{t('student.unauthorized')}</h2>
        <p>{t('student.unauthorizedDesc')}</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.title}>{t('student.dashboard')}</h1>
        </div>
        <div style={styles.headerRight}>
          <CollaborationIndicatorReal />
          <button onClick={() => setShowJoinModal(true)} style={styles.joinButton}>
            {t('student.joinClassroom')}
          </button>
          <button onClick={() => logout()} style={styles.logoutButton}>
            {t('student.logout')}
          </button>
        </div>
      </header>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {!classroomId && classrooms.length === 0 && !loading ? (
        <div style={styles.emptyState}>
          <h3>{t('student.noClassrooms')}</h3>
          <p>{t('student.noClassroomsDesc')}</p>
          <button onClick={() => setShowJoinModal(true)} style={styles.joinButtonLarge}>
            {t('student.joinClassroom')}
          </button>
        </div>
      ) : (
        <>
          {!classroomId && (
            <div style={styles.classroomList}>
              {classrooms.map(classroom => (
                <div key={classroom.id} style={styles.classroomCard} onClick={() => navigate(`/student/${classroom.id}`)}>
                  <div style={styles.cardHeader}>
                    <h3 style={styles.cardTitle}>{classroom.name}</h3>
                    <span style={styles.codeBadge}>{t('student.code')}: {classroom.code}</span>
                  </div>
                  <p style={styles.cardDescription}>{classroom.description || t('student.noDescription')}</p>
                  <div style={styles.cardMeta}>
                    <span>{t('student.exercises')}: {classroom.exercise_count}</span>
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
                  <p style={styles.detailMeta}>{t('student.code')}: {selectedClassroom.code} | {t('student.exercises')}: {selectedClassroom.exercises.length}</p>
                </div>
                <button onClick={() => navigate('/student')} style={styles.backButton}>
                  {t('student.back')}
                </button>
              </div>

              <div style={styles.tabs}>
                {(['myclasses', 'myexercises', 'mysubmissions', 'mygroups'] as StudentTab[]).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    style={{
                      ...styles.tab,
                      ...(activeTab === tab ? styles.tabActive : {}),
                    }}
                  >
                    {t(`student.tabs.${tab}`)}
                  </button>
                ))}
              </div>

              {activeTab === 'myclasses' && (
                <div style={styles.tabContent}>
                  <div style={styles.classroomList}>
                    {classrooms.map(classroom => (
                      <div key={classroom.id} style={styles.classroomCard} onClick={() => navigate(`/student/${classroom.id}`)}>
                        <div style={styles.cardHeader}>
                          <h3 style={styles.cardTitle}>{classroom.name}</h3>
                          <span style={styles.codeBadge}>{t('student.code')}: {classroom.code}</span>
                        </div>
                        <p style={styles.cardDescription}>{classroom.description || t('student.noDescription')}</p>
                        <div style={styles.cardMeta}>
                          <span>{t('student.exercises')}: {classroom.exercise_count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'myexercises' && (
                <div style={styles.tabContent}>
                  <div style={styles.sectionHeader}>
                    <h3>{t('student.myExercises')}</h3>
                  </div>
                  {selectedClassroom.exercises.length === 0 ? (
                    <p style={styles.empty}>{t('student.noExercises')}</p>
                  ) : (
                    <div style={styles.tableContainer}>
                      <table style={styles.table}>
                        <thead>
                          <tr>
                            <th>{t('student.exercise.title')}</th>
                            <th>{t('student.exercise.type')}</th>
                            <th>{t('student.exercise.dueDate')}</th>
                            <th>{t('student.exercise.status')}</th>
                            <th>{t('student.exercise.actions')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedClassroom.exercises.map(ex => (
                            <tr key={ex.id}>
                              <td>{ex.title}</td>
                              <td>{ex.type}</td>
                              <td>{ex.due_date ? new Date(ex.due_date).toLocaleDateString() : '-'}</td>
                              <td>
                                <span style={{
                                  ...styles.statusBadge,
                                  background: ex.status === 'published' ? '#4ade80' : ex.status === 'draft' ? '#f59e0b' : '#6b7280'
                                }}>
                                  {ex.status}
                                </span>
                              </td>
                              <td>
                                <button onClick={() => navigate(`/student/${classroomId}/exercises/${ex.id}`)} style={styles.actionButtonSmall}>
                                  {t('student.view')}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'mysubmissions' && (
                <div style={styles.tabContent}>
                  <div style={styles.sectionHeader}>
                    <h3>{t('student.mySubmissions')}</h3>
                  </div>
                  <div style={styles.tableContainer}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th>{t('student.submission.exercise')}</th>
                          <th>{t('student.submission.status')}</th>
                          <th>{t('student.submission.submittedAt')}</th>
                          <th>{t('student.submission.grade')}</th>
                          <th>{t('student.submission.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedClassroom.exercises.flatMap(ex =>
                          (ex as any).submissions?.map((sub: any) => (
                            <tr key={sub.id}>
                              <td>{ex.title}</td>
                              <td>
                                <span style={{
                                  ...styles.statusBadge,
                                  background: sub.status === 'graded' ? '#4ade80' : sub.status === 'submitted' ? '#4fc3f7' : sub.status === 'late' ? '#f59e0b' : '#6b7280'
                                }}>
                                  {t(`student.submissionStatus.${sub.status}`)}
                                </span>
                              </td>
                              <td>{sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString() : '-'}</td>
                              <td>{sub.total_points !== undefined ? `${sub.total_points}/${ex.max_points}` : '-'}</td>
                              <td>
                                <button onClick={() => navigate(`/student/${classroomId}/exercises/${ex.id}/submissions/${sub.id}`)} style={styles.actionButtonSmall}>
                                  {t('student.view')}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'mygroups' && (
                <div style={styles.tabContent}>
                  <GroupManagement
                    classroomId={classroomId}
                    enrollments={selectedClassroom.enrollments}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showJoinModal && (
        <div style={styles.modalOverlay} onClick={() => setShowJoinModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <h2>{t('student.joinClassroom')}</h2>
            <form onSubmit={handleJoinClassroom} style={styles.modalForm}>
              <div style={styles.formGroup}>
                <label>{t('student.joinCode')}</label>
                <input
                  type="text"
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t('student.joinCodePlaceholder')}
                  style={styles.input}
                  required
                  autoFocus
                  maxLength={8}
                />
              </div>
              <div style={styles.modalActions}>
                <button type="button" onClick={() => setShowJoinModal(false)} style={styles.cancelButton}>
                  {t('common.cancel')}
                </button>
                <button type="submit" style={styles.submitButton}>
                  {t('student.join')}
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
    maxWidth: 1000,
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
  joinButtonLarge: {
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
  empty: {
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--wb-9)',
  },
  statusBadge: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--color-fg-on-action)',
    padding: '2px 8px',
    borderRadius: 10,
    textTransform: 'capitalize',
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
  unauthorized: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    textAlign: 'center',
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
    width: 420,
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
};