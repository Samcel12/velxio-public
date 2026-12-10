import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { getClassroom, getExercise, updateExercise, createOrUpdateRubric, getRubric } from '../services/classroomService';
import type { ExerciseDetailResponse, ExerciseRubricResponse, ExerciseUpdate, ExerciseRubricCreate } from '../types/classroom';
import { CollaborationIndicatorReal } from '../components/layout/CollaborationStatusReal';

interface ExerciseEditorPageProps {
  classroomId?: string;
}

export const ExerciseEditorPage: React.FC<ExerciseEditorPageProps> = ({ classroomId: propsClassroomId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ classroomId: string; exerciseId: string }>();
  const { user } = useAuthStore();
  const classroomId = propsClassroomId || params.classroomId;
  const exerciseId = params.exerciseId;

  const [exercise, setExercise] = useState<ExerciseDetailResponse | null>(null);
  const [rubric, setRubric] = useState<ExerciseRubricResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'details' | 'rubric' | 'settings'>('details');

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    instructions: '',
    type: 'code' as 'code' | 'circuit' | 'hybrid' | 'quiz',
    status: 'draft' as 'draft' | 'published' | 'archived',
    max_points: 100,
    allow_group_submission: false,
    max_group_size: 4,
    due_date: '',
    available_from: '',
    available_until: '',
    allow_late_submission: true,
    late_penalty_percent: 10,
    starter_project_id: '',
  });

  const [rubricCriteria, setRubricCriteria] = useState<Array<{ id: string; name: string; description: string; max_points: number }>>([
    { id: 'c1', name: '', description: '', max_points: 10 },
  ]);

  useEffect(() => {
    loadData();
  }, [classroomId, exerciseId]);

  const loadData = async () => {
    if (!classroomId || !exerciseId) return;
    setLoading(true);
    try {
      const [exerciseData, rubricData] = await Promise.all([
        getExercise(classroomId, exerciseId),
        getRubric(classroomId, exerciseId).catch(() => null),
      ]);
      setExercise(exerciseData);
      setFormData({
        title: exerciseData.title,
        description: exerciseData.description || '',
        instructions: (exerciseData as any).instructions || '',
        type: exerciseData.type,
        status: exerciseData.status,
        max_points: exerciseData.max_points,
        allow_group_submission: exerciseData.allow_group_submission,
        max_group_size: exerciseData.max_group_size,
        due_date: exerciseData.due_date || '',
        available_from: (exerciseData as any).available_from || '',
        available_until: (exerciseData as any).available_until || '',
        allow_late_submission: exerciseData.allow_late_submission,
        late_penalty_percent: exerciseData.late_penalty_percent,
        starter_project_id: exerciseData.starter_project_id || '',
      });
      if (rubricData) {
        setRubric(rubricData);
        setRubricCriteria(rubricData.criteria);
      }
    } catch (err) {
      setError(t('exercise.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDetails = async () => {
    if (!exerciseId || !classroomId) return;
    setSaving(true);
    try {
      const updateData: any = { ...formData };
      // Convert empty strings to undefined for optional fields
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === '') updateData[key] = undefined;
      });
      if (updateData.status === 'published' && exercise?.status !== 'published') {
        updateData.published_at = new Date().toISOString();
      }
      await updateExercise(classroomId, exerciseId, updateData);
      // Refresh
      const data = await getExercise(classroomId!, exerciseId!);
      setExercise(data);
      setFormData(prev => ({ ...prev, ...data }));
    } catch (err) {
      setError(t('exercise.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleRubricChange = (index: number, field: string, value: string | number) => {
    setRubricCriteria(prev => prev.map((c, i) => i === index ? { ...c, [field]: value } : c));
  };

  const addCriterion = () => {
    setRubricCriteria(prev => [...prev, { id: `c${prev.length + 1}`, name: '', description: '', max_points: 10 }]);
  };

  const removeCriterion = (index: number) => {
    if (rubricCriteria.length <= 1) return;
    setRubricCriteria(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveRubric = async () => {
    if (!exerciseId || !classroomId) return;
    setSaving(true);
    try {
      const criteria = rubricCriteria.map(c => ({
        id: c.id,
        name: c.name,
        description: c.description,
        max_points: c.max_points,
      }));
      await createOrUpdateRubric(classroomId, exerciseId, { criteria });
      const data = await getRubric(classroomId, exerciseId);
      setRubric(data);
    } catch (err) {
      setError(t('exercise.rubricSaveError'));
    } finally {
      setSaving(false);
    }
  };

  if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
    return (
      <div style={styles.unauthorized}>
        <h2>{t('exercise.unauthorized')}</h2>
        <p>{t('exercise.unauthorizedDesc')}</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button onClick={() => navigate(`/teacher/${classroomId}`)} style={styles.backButton}>
            {t('common.back')}
          </button>
          <h1 style={styles.title}>
            {exercise ? t('exercise.editTitle', { title: exercise.title }) : t('exercise.createTitle')}
          </h1>
        </div>
        <div style={styles.headerRight}>
          <CollaborationIndicatorReal />
        </div>
      </header>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>{t('exercise.loading')}</div>
      ) : (
        <>
          <div style={styles.sectionTabs}>
            {(['details', 'rubric', 'settings'] as const).map(section => (
              <button
                key={section}
                onClick={() => setActiveSection(section)}
                style={{
                  ...styles.sectionTab,
                  ...(activeSection === section ? styles.sectionTabActive : {}),
                }}
              >
                {t(`exercise.sections.${section}`)}
              </button>
            ))}
          </div>

          {activeSection === 'details' && (
            <div style={styles.formContainer}>
              <div style={styles.formGrid}>
                <div style={styles.formGroup}>
                  <label>{t('exercise.title')}</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder={t('exercise.titlePlaceholder')}
                    style={styles.input}
                    required
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.type')}</label>
                  <select
                    value={formData.type}
                    onChange={e => setFormData(prev => ({ ...prev, type: e.target.value as any }))}
                    style={styles.select}
                  >
                    <option value="code">{t('exercise.type.code')}</option>
                    <option value="circuit">{t('exercise.type.circuit')}</option>
                    <option value="hybrid">{t('exercise.type.hybrid')}</option>
                    <option value="quiz">{t('exercise.type.quiz')}</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.status')}</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
                    style={styles.select}
                  >
                    <option value="draft">{t('exercise.status.draft')}</option>
                    <option value="published">{t('exercise.status.published')}</option>
                    <option value="archived">{t('exercise.status.archived')}</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.maxPoints')}</label>
                  <input
                    type="number"
                    value={formData.max_points}
                    onChange={e => setFormData(prev => ({ ...prev, max_points: parseInt(e.target.value) || 0 }))}
                    min="1"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroupFull}>
                  <label>{t('exercise.description')}</label>
                  <textarea
                    value={formData.description}
                    onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder={t('exercise.descriptionPlaceholder')}
                    style={{ ...styles.textarea, minHeight: 80 }}
                  />
                </div>

                <div style={styles.formGroupFull}>
                  <label>{t('exercise.instructions')}</label>
                  <textarea
                    value={formData.instructions}
                    onChange={e => setFormData(prev => ({ ...prev, instructions: e.target.value }))}
                    placeholder={t('exercise.instructionsPlaceholder')}
                    style={{ ...styles.textarea, minHeight: 120 }}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.maxPoints')}</label>
                  <input
                    type="number"
                    value={formData.max_points}
                    onChange={e => setFormData(prev => ({ ...prev, max_points: parseInt(e.target.value) || 0 }))}
                    min="1"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.maxGroupSize')}</label>
                  <input
                    type="number"
                    value={formData.max_group_size}
                    onChange={e => setFormData(prev => ({ ...prev, max_group_size: parseInt(e.target.value) || 1 }))}
                    min="1"
                    max="10"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>
                    <input
                      type="checkbox"
                      checked={formData.allow_group_submission}
                      onChange={e => setFormData(prev => ({ ...prev, allow_group_submission: e.target.checked }))}
                    />
                    {t('exercise.allowGroupSubmission')}
                  </label>
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.dueDate')}</label>
                  <input
                    type="datetime-local"
                    value={formData.due_date}
                    onChange={e => setFormData(prev => ({ ...prev, due_date: e.target.value }))}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.availableFrom')}</label>
                  <input
                    type="datetime-local"
                    value={formData.available_from}
                    onChange={e => setFormData(prev => ({ ...prev, available_from: e.target.value }))}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.availableUntil')}</label>
                  <input
                    type="datetime-local"
                    value={formData.available_until}
                    onChange={e => setFormData(prev => ({ ...prev, available_until: e.target.value }))}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>
                    <input
                      type="checkbox"
                      checked={formData.allow_late_submission}
                      onChange={e => setFormData(prev => ({ ...prev, allow_late_submission: e.target.checked }))}
                    />
                    {t('exercise.allowLateSubmission')}
                  </label>
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.latePenalty')}</label>
                  <input
                    type="number"
                    value={formData.late_penalty_percent}
                    onChange={e => setFormData(prev => ({ ...prev, late_penalty_percent: parseInt(e.target.value) || 0 }))}
                    min="0"
                    max="100"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label>{t('exercise.starterProject')}</label>
                  <input
                    type="text"
                    value={formData.starter_project_id}
                    onChange={e => setFormData(prev => ({ ...prev, starter_project_id: e.target.value }))}
                    placeholder="Project UUID"
                    style={styles.input}
                  />
                </div>

                <div style={styles.formActions}>
                  <button onClick={handleSaveDetails} style={styles.saveButton} disabled={saving}>
                    {saving ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'rubric' && (
            <div style={styles.rubricContainer}>
              <div style={styles.rubricHeader}>
                <h3>{t('exercise.rubric')}</h3>
                <button onClick={addCriterion} style={styles.addCriterionButton}>
                  {t('exercise.addCriterion')}
                </button>
              </div>
              <div style={styles.rubricTable}>
                <table style={styles.rubricTable}>
                  <thead>
                    <tr>
                      <th style={{ width: '200px' }}>{t('exercise.criterion.name')}</th>
                      <th>{t('exercise.criterion.description')}</th>
                      <th style={{ width: '100px' }}>{t('exercise.criterion.maxPoints')}</th>
                      <th style={{ width: '50px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rubricCriteria.map((criterion, index) => (
                      <tr key={criterion.id}>
                        <td>
                          <input
                            type="text"
                            value={criterion.name}
                            onChange={e => handleRubricChange(index, 'name', e.target.value)}
                            placeholder={t('exercise.criterion.namePlaceholder')}
                            style={styles.rubricInput}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={criterion.description}
                            onChange={e => handleRubricChange(index, 'description', e.target.value)}
                            placeholder={t('exercise.criterion.descriptionPlaceholder')}
                            style={styles.rubricInput}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            value={criterion.max_points}
                            onChange={e => handleRubricChange(index, 'max_points', parseInt(e.target.value) || 0)}
                            min="1"
                            style={{ ...styles.rubricInput, width: '80px' }}
                          />
                        </td>
                        <td>
                          {rubricCriteria.length > 1 && (
                            <button onClick={() => removeCriterion(index)} style={styles.removeButton}>
                              {t('common.delete')}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={styles.rubricActions}>
                <button onClick={handleSaveRubric} style={styles.saveButton} disabled={saving}>
                  {saving ? t('common.saving') : t('exercise.saveRubric')}
                </button>
              </div>
              <div style={styles.rubricTotal}>
                <strong>{t('exercise.rubricTotal')}: </strong>
                {rubricCriteria.reduce((sum, c) => sum + c.max_points, 0)} / {formData.max_points}
              </div>
            </div>
          )}

          {activeSection === 'settings' && (
            <div style={styles.settingsContainer}>
              <h3>{t('exercise.settings')}</h3>
              <div style={styles.settingGroup}>
                <h4>{t('exercise.settings.visibility')}</h4>
                <div style={styles.formGroup}>
                  <label>
                    <input
                      type="checkbox"
                      checked={formData.allow_late_submission}
                      onChange={e => setFormData(prev => ({ ...prev, allow_late_submission: e.target.checked }))}
                    />
                    {t('exercise.allowLateSubmission')}
                  </label>
                </div>
                <div style={styles.formGroup}>
                  <label>{t('exercise.latePenalty')}</label>
                  <input
                    type="number"
                    value={formData.late_penalty_percent}
                    onChange={e => setFormData(prev => ({ ...prev, late_penalty_percent: parseInt(e.target.value) || 0 }))}
                    min="0"
                    max="100"
                    style={styles.input}
                  />
                </div>
              </div>
              <div style={styles.settingGroup}>
                <h4>{t('exercise.settings.availability')}</h4>
                <div style={styles.formGroup}>
                  <label>{t('exercise.availableFrom')}</label>
                  <input
                    type="datetime-local"
                    value={formData.available_from}
                    onChange={e => setFormData(prev => ({ ...prev, available_from: e.target.value }))}
                    style={styles.input}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label>{t('exercise.availableUntil')}</label>
                  <input
                    type="datetime-local"
                    value={formData.available_until}
                    onChange={e => setFormData(prev => ({ ...prev, available_until: e.target.value }))}
                    style={styles.input}
                  />
                </div>
              </div>
              <div style={styles.settingGroup}>
                <h4>{t('exercise.settings.groupWork')}</h4>
                <div style={styles.formGroup}>
                  <label>
                    <input
                      type="checkbox"
                      checked={formData.allow_group_submission}
                      onChange={e => setFormData(prev => ({ ...prev, allow_group_submission: e.target.checked }))}
                    />
                    {t('exercise.allowGroupSubmission')}
                  </label>
                </div>
                <div style={styles.formGroup}>
                  <label>{t('exercise.maxGroupSize')}</label>
                  <input
                    type="number"
                    value={formData.max_group_size}
                    onChange={e => setFormData(prev => ({ ...prev, max_group_size: parseInt(e.target.value) || 1 }))}
                    min="1"
                    max="10"
                    style={styles.input}
                  />
                </div>
              </div>
            </div>
          )}
        </>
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
  sectionTabs: {
    display: 'flex',
    gap: 4,
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--wb-6)',
    paddingBottom: 4,
  },
  sectionTab: {
    background: 'transparent',
    border: 'none',
    color: 'var(--wb-10)',
    padding: '8px 16px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 6,
  },
  sectionTabActive: {
    color: '#0e639c',
    background: 'rgba(14,99,156,0.1)',
  },
  formContainer: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '1rem',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  formGroupFull: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--wb-12)',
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
  },
  select: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.5rem',
    marginTop: '1rem',
    paddingTop: '1rem',
    borderTop: '1px solid var(--wb-6)',
  },
  saveButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  rubricContainer: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
  },
  rubricHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1rem',
  },
  addCriterionButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 6,
    color: 'var(--color-fg-on-action)',
    padding: '8px 16px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  rubricTable: {
    overflowX: 'auto',
  },
  rubricInput: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
    width: '100%',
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
  rubricActions: {
    marginTop: '1rem',
    display: 'flex',
    justifyContent: 'flex-end',
  },
  rubricTotal: {
    marginTop: '1rem',
    paddingTop: '1rem',
    borderTop: '1px solid var(--wb-6)',
    fontSize: 13,
    color: 'var(--wb-10)',
  },
  settingsContainer: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.5rem',
  },
  settingGroup: {
    marginBottom: '2rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid var(--wb-6)',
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
  loading: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-10)',
  },
};