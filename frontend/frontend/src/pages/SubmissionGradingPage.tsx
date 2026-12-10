import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { getSubmissions, getMySubmission, updateSubmission, gradeSubmission } from '../services/classroomService';
import type { SubmissionDetailResponse, SubmissionGradeCreate } from '../types/classroom';
import { CollaborationIndicatorReal } from '../components/layout/CollaborationStatusReal';

interface SubmissionGradingPageProps {
  classroomId?: string;
}

export const SubmissionGradingPage: React.FC<SubmissionGradingPageProps> = ({ classroomId: propsClassroomId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ classroomId: string; exerciseId: string; submissionId: string }>();
  const { user } = useAuthStore();
  const classroomId = propsClassroomId || params.classroomId;
  const exerciseId = params.exerciseId;
  const submissionId = params.submissionId;

  const [submission, setSubmission] = useState<SubmissionDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Grade form state
  const [grades, setGrades] = useState<Array<{ criterion_id: string; criterion_name: string; max_points: number; earned_points: number; feedback: string }>>([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    loadSubmission();
  }, [classroomId, exerciseId, submissionId]);

  const loadSubmission = async () => {
    if (!classroomId || !exerciseId || !submissionId) return;
    setLoading(true);
    try {
      const isTeacher = user?.role === 'teacher' || user?.role === 'admin';
      const data = isTeacher
        ? await getSubmissions(classroomId, exerciseId).then(subs => subs.find(s => s.id === submissionId))
        : await getMySubmission(classroomId, exerciseId);

      if (!data) {
        setError(t('submission.notFound'));
        return;
      }

      setSubmission(data);

      // Initialize grade form with existing grades or create from rubric
      if (data.grades && data.grades.length > 0) {
        setGrades(data.grades.map(g => ({
          criterion_id: g.criterion_id,
          criterion_name: g.criterion_name,
          max_points: g.max_points,
          earned_points: g.earned_points,
          feedback: g.feedback || '',
        })));
      } else if ((data as any).exercise?.rubric?.criteria) {
        // Initialize from rubric criteria
        const criteria = (data as any).exercise.rubric.criteria;
        setGrades(criteria.map((c: any) => ({
          criterion_id: c.id,
          criterion_name: c.name,
          max_points: c.max_points,
          earned_points: 0,
          feedback: '',
        })));
      }

      if (data.total_points !== undefined) {
        setTotalPoints(data.total_points);
      }
      if (data.feedback) {
        setFeedback(data.feedback);
      }
    } catch (err) {
      setError(t('submission.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleGradeChange = (index: number, field: string, value: string | number) => {
    setGrades(prev => prev.map((g, i) => i === index ? { ...g, [field]: value } : g));
    if (field === 'earned_points') {
      const newGrades = grades.map((g, i) => i === index ? { ...g, earned_points: Number(value) } : g);
      setTotalPoints(newGrades.reduce((sum, g) => sum + g.earned_points, 0));
    }
  };

  const handleSaveDraft = async () => {
    if (!submission) return;
    setSaving(true);
    try {
      await updateSubmission(classroomId!, exerciseId!, submissionId, {
        notes: (submission as any).notes,
        status: 'draft',
      });
      setError(t('submission.saved'));
      setTimeout(() => setError(null), 3000);
    } catch (err) {
      setError(t('submission.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitGrades = async () => {
    if (!submission) return;
    setSaving(true);
    try {
      const gradeData = grades.map(g => ({
        criterion_id: g.criterion_id,
        criterion_name: g.criterion_name,
        max_points: g.max_points,
        earned_points: g.earned_points,
        feedback: g.feedback,
      }));

      await gradeSubmission(classroomId!, exerciseId!, submissionId!, gradeData, totalPoints, feedback || undefined);
      setError(t('submission.gradedSuccess'));
      setTimeout(() => setError(null), 3000);
      // Refresh
      loadSubmission();
    } catch (err) {
      setError(t('submission.gradeError'));
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToStudent = async () => {
    if (!submission) return;
    setSaving(true);
    try {
      await updateSubmission(classroomId!, exerciseId!, submissionId, {
        status: 'returned',
      });
      setError(t('submission.returned'));
      setTimeout(() => setError(null), 3000);
      loadSubmission();
    } catch (err) {
      setError(t('submission.saveError'));
    } finally {
      setSaving(false);
    }
  };

  if (!user || (user.role !== 'teacher' && user.role !== 'admin' && user.role !== 'student')) {
    return (
      <div style={styles.unauthorized}>
        <h2>{t('submission.unauthorized')}</h2>
        <p>{t('submission.unauthorizedDesc')}</p>
      </div>
    );
  }

  const isTeacher = user.role === 'teacher' || user.role === 'admin';
  const isOwner = submission && submission.student_id === user?.id;

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button onClick={() => navigate(`/student/${classroomId}/exercises/${exerciseId}`)} style={styles.backButton}>
            {t('common.back')}
          </button>
          <h1 style={styles.title}>
            {submission ? t('submission.grading', { title: (submission as any).exercise?.title || '' }) : t('submission.loading')}
          </h1>
        </div>
        <div style={styles.headerRight}>
          <CollaborationIndicatorReal />
        </div>
      </header>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>{t('submission.loading')}</div>
      ) : submission ? (
        <div style={styles.container}>
          <div style={styles.headerInfo}>
            <div style={styles.infoRow}>
              <span style={styles.label}>{t('submission.exercise')}</span>
              <span style={styles.value}>{(submission as any).exercise?.title || 'N/A'}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.label}>{t('submission.student')}</span>
              <span style={styles.value}>{submission.student_username}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.label}>{t('submission.status')}</span>
              <span style={{ ...styles.statusBadge, background: getStatusColor(submission.status) }}>
                {t(`submission.status.${submission.status}`)}
              </span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.label}>{t('submission.submittedAt')}</span>
              <span style={styles.value}>{submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : t('submission.notSubmitted')}</span>
            </div>
          </div>

          {isTeacher && (
            <div style={styles.gradingSection}>
              <h3>{t('submission.grading')}</h3>

              <div style={styles.rubricTable}>
                <table style={styles.rubricTable}>
                  <thead>
                    <tr>
                      <th style={{ width: '200px' }}>{t('submission.criterion')}</th>
                      <th style={{ width: '100px' }}>{t('submission.maxPoints')}</th>
                      <th style={{ width: '120px' }}>{t('submission.earnedPoints')}</th>
                      <th style={{ width: '200px' }}>{t('submission.feedback')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((grade, index) => (
                      <tr key={grade.criterion_id}>
                        <td style={styles.criterionCell}>
                          <strong>{grade.criterion_name}</strong>
                        </td>
                        <td style={styles.centered}>{grade.max_points}</td>
                        <td style={styles.centered}>
                          <input
                            type="number"
                            value={grade.earned_points}
                            onChange={e => handleGradeChange(index, 'earned_points', parseInt(e.target.value) || 0)}
                            min="0"
                            max={grade.max_points}
                            style={{ ...styles.gradeInput, width: '80px' }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={grade.feedback}
                            onChange={e => handleGradeChange(index, 'feedback', e.target.value)}
                            placeholder={t('submission.feedbackPlaceholder')}
                            style={{ ...styles.feedbackInput, width: '100%' }}
                          />
                        </td>
                      </tr>
                    ))}
                    <tr style={{ fontWeight: 'bold', background: 'var(--wb-2)' }}>
                      <td>{t('submission.total')}</td>
                      <td style={styles.centered}>{grades.reduce((sum, g) => sum + g.max_points, 0)}</td>
                      <td style={styles.centered}>
                        <input
                          type="number"
                          value={totalPoints}
                          onChange={e => setTotalPoints(parseInt(e.target.value) || 0)}
                          style={{ ...styles.gradeInput, width: '80px' }}
                        />
                      </td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div style={styles.feedbackSection}>
                <label>{t('submission.overallFeedback')}</label>
                <textarea
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
                  placeholder={t('submission.feedbackPlaceholder')}
                  style={{ ...styles.textarea, minHeight: 100 }}
                />
              </div>

              <div style={styles.gradingActions}>
                <button onClick={handleSaveDraft} style={styles.draftButton}>
                  {t('submission.saveDraft')}
                </button>
                <button onClick={handleSubmitGrades} style={styles.submitGradesButton} disabled={saving}>
                  {saving ? t('common.saving') : t('submission.submitGrades')}
                </button>
                {submission.status === 'graded' && (
                  <button onClick={handleReturnToStudent} style={styles.returnButton}>
                    {t('submission.returnToStudent')}
                  </button>
                )}
              </div>
            </div>
          )}

          {!isTeacher && (
            <div style={styles.studentView}>
              <h3>{t('submission.mySubmission')}</h3>
              <div style={styles.infoRow}>
                <span style={styles.label}>{t('submission.status')}</span>
                <span style={{ ...styles.statusBadge, background: getStatusColor(submission.status) }}>
                  {t(`submission.status.${submission.status}`)}
                </span>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.label}>{t('submission.submittedAt')}</span>
                <span style={styles.value}>{submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : t('submission.notSubmitted')}</span>
              </div>
              {submission.total_points !== undefined && (
                <div style={styles.infoRow}>
                  <span style={styles.label}>{t('submission.grade')}</span>
                  <span style={styles.value}><strong>{submission.total_points} / {(submission as any).exercise?.max_points || 'N/A'}</strong></span>
                </div>
              )}
              {submission.feedback && (
                <div style={styles.feedbackSection}>
                  <label>{t('submission.teacherFeedback')}</label>
                  <div style={styles.feedbackDisplay}>{submission.feedback}</div>
                </div>
              )}
              {submission.grades && submission.grades.length > 0 && (
                <div style={styles.rubricTable}>
                  <h4>{t('submission.detailedGrades')}</h4>
                  <table style={styles.rubricTable}>
                    <thead>
                      <tr>
                        <th>{t('submission.criterion')}</th>
                        <th style={{ width: '80px' }}>{t('submission.maxPoints')}</th>
                        <th style={{ width: '100px' }}>{t('submission.earnedPoints')}</th>
                        <th>{t('submission.feedback')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submission.grades.map((grade: any) => (
                        <tr key={grade.criterion_id}>
                          <td>{grade.criterion_name}</td>
                          <td style={styles.centered}>{grade.max_points}</td>
                          <td style={styles.centered}>{grade.earned_points}</td>
                          <td>{grade.feedback || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};

function getStatusColor(status: string): string {
  switch (status) {
    case 'graded': return '#4ade80';
    case 'submitted': return '#4fc3f7';
    case 'late': return '#f59e0b';
    case 'returned': return '#6b7280';
    default: return '#6b7280';
  }
}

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
  backButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-12)',
    padding: '8px 16px',
    fontSize: 13,
    cursor: 'pointer',
  },
  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 700,
    color: 'var(--wb-12)',
  },
  loading: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-10)',
  },
  headerInfo: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 8,
    padding: '1rem',
    marginBottom: '1.5rem',
  },
  infoRow: {
    display: 'flex',
    gap: '1rem',
    padding: '0.5rem 0',
    borderBottom: '1px solid var(--wb-6)',
  },
  label: {
    fontWeight: 600,
    color: 'var(--wb-10)',
    minWidth: '120px',
  },
  value: {
    color: 'var(--wb-12)',
    flex: 1,
  },
  statusBadge: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--color-fg-on-action)',
    padding: '2px 8px',
    borderRadius: 10,
    textTransform: 'capitalize',
  },
  gradingSection: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
    marginBottom: '1.5rem',
  },
  rubricTable: {
    overflowX: 'auto',
  },
  criterionCell: {
    fontWeight: 500,
    color: 'var(--wb-12)',
  },
  centered: {
    textAlign: 'center',
  },
  gradeInput: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    padding: '6px 8px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
    width: '100%',
  },
  feedbackInput: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
    width: '100%',
  },
  feedbackSection: {
    marginTop: '1.5rem',
  },
  textarea: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
    resize: 'vertical',
    fontFamily: 'inherit',
    width: '100%',
    minHeight: 100,
  },
  gradingActions: {
    display: 'flex',
    gap: '0.5rem',
    marginTop: '1.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid var(--wb-6)',
  },
  draftButton: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-12)',
    padding: '10px 20px',
    fontSize: 13,
    cursor: 'pointer',
  },
  submitGradesButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  returnButton: {
    background: '#4fc3f7',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  studentView: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
  },
  feedbackDisplay: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
    padding: '1rem',
    marginTop: '0.5rem',
    whiteSpace: 'pre-wrap',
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