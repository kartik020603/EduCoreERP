'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { Examination, ExamMark, ReportCard } from '@/types/erp.types';
import { calculateGrade } from '@/lib/finance';
import {
  Printer,
  Save,
  Plus,
  X,
  Calendar,
  Trash2,
  Layers,
  BookOpen,
  Loader2
} from 'lucide-react';

export const ExaminationView: React.FC = () => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [exams, setExams] = useState<Examination[]>(() => erpStore.getExams(currentInstitution.id));
  const classes = erpStore.getClasses(currentInstitution.id);
  const subjects = erpStore.getSubjects(currentInstitution.id);
  const students = erpStore.getStudents(currentInstitution.id);
  const teachers = erpStore.getTeachers(currentInstitution.id);

  const [activeTab, setActiveTab] = useState<'MARKS_ENTRY' | 'REPORT_CARDS'>('MARKS_ENTRY');
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Resolve subjects belonging to an exam (All Subjects of class OR particular subject)
  const getScopedSubjects = (exam?: Examination) => {
    const clsTarget = exam?.className && exam.className !== 'ALL' ? exam.className : null;
    const classSubjs = clsTarget
      ? subjects.filter(subj => subj.classes.includes(clsTarget))
      : subjects;
    const pool = classSubjs.length > 0 ? classSubjs : subjects;

    if (exam?.subjectName && exam.subjectName !== 'ALL') {
      const single = pool.filter(s => s.name === exam.subjectName);
      if (single.length > 0) return single;
      const fallback = subjects.filter(s => s.name === exam.subjectName);
      if (fallback.length > 0) return fallback;
      return [{ id: 'custom-subj', institutionId: currentInstitution.id, name: exam.subjectName, code: 'SUBJ', type: 'THEORY' as const, classes: [] }];
    }
    return pool;
  };

  const getScopedStudents = (exam?: Examination) => {
    const clsTarget = exam?.className && exam.className !== 'ALL' ? exam.className : null;
    if (!clsTarget) return students;
    const secTarget = exam?.sectionName && exam.sectionName !== 'ALL' ? exam.sectionName : null;
    return students.filter(s =>
      s.className === clsTarget && (!secTarget || s.sectionName === secTarget)
    );
  };

  const formatExamScope = (exam?: Examination) => {
    if (!exam) return '';
    const clsLabel =
      !exam.className || exam.className === 'ALL'
        ? 'All Classes'
        : exam.sectionName && exam.sectionName !== 'ALL'
        ? `${exam.className} (${exam.sectionName})`
        : `${exam.className} — All Sections`;
    const subjLabel =
      exam.subjectName && exam.subjectName !== 'ALL'
        ? exam.subjectName
        : 'All Subjects';
    return `${clsLabel} • ${subjLabel}`;
  };

  const buildMarksMatrix = (examId: string): Record<string, Record<string, number>> => {
    const matrix: Record<string, Record<string, number>> = {};
    if (!examId) return matrix;
    erpStore.getMarks(currentInstitution.id, examId).forEach(m => {
      if (!matrix[m.studentId]) matrix[m.studentId] = {};
      matrix[m.studentId][m.subjectName] = m.marksObtained;
    });
    return matrix;
  };

  const initialExam = exams.find(e => e.id === (exams[0]?.id || ''));
  const initialScopedSubjects = getScopedSubjects(initialExam);
  const initialScopedStudents = getScopedStudents(initialExam);

  // 'ALL' enters marks across all individual subjects simultaneously; or pick a single subject name
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>(
    initialExam?.subjectName && initialExam.subjectName !== 'ALL'
      ? initialExam.subjectName
      : 'ALL'
  );
  const [selectedStudentId, setSelectedStudentId] = useState(initialScopedStudents[0]?.id || '');
  const [marksMatrix, setMarksMatrix] = useState<Record<string, Record<string, number>>>(() =>
    buildMarksMatrix(exams[0]?.id || '')
  );
  const [isSaved, setIsSaved] = useState(false);

  // Create Exam Modal state
  const [isCreateExamOpen, setIsCreateExamOpen] = useState(false);
  const [newExamName, setNewExamName] = useState('');
  const [newExamType, setNewExamType] = useState<Examination['type']>('UNIT_TEST');
  const [newExamClass, setNewExamClass] = useState(classes[0]?.name || 'ALL');
  const [newExamSection, setNewExamSection] = useState('ALL');
  const [newExamSubject, setNewExamSubject] = useState('ALL');
  const [newExamMaxMarks, setNewExamMaxMarks] = useState(100);
  const [newExamPassMarks, setNewExamPassMarks] = useState(40);
  const [newExamStart, setNewExamStart] = useState(new Date().toISOString().split('T')[0]);
  const [newExamEnd, setNewExamEnd] = useState(new Date().toISOString().split('T')[0]);

  const modalSelectedClassObj = classes.find(c => c.name === newExamClass);
  const modalClassSections = modalSelectedClassObj?.sections?.map(s => s.name) || [];
  const modalAvailableSubjects =
    newExamClass && newExamClass !== 'ALL'
      ? subjects.filter(s => s.classes.includes(newExamClass))
      : subjects;
  const modalSubjectOptions =
    modalAvailableSubjects.length > 0 ? modalAvailableSubjects : subjects;

  const selectedExam = exams.find(e => e.id === selectedExamId);
  const examTargetClass = selectedExam?.className && selectedExam.className !== 'ALL' ? selectedExam.className : null;
  const isSingleSubjectExam = Boolean(selectedExam?.subjectName && selectedExam.subjectName !== 'ALL');
  const examSubjects = getScopedSubjects(selectedExam);
  const examStudents = getScopedStudents(selectedExam);
  const examMaxMarks = selectedExam?.maxMarks || 100;
  const examPassMarks = selectedExam?.passMarks ?? Math.round(examMaxMarks * 0.4);
  const examScopeLabel = formatExamScope(selectedExam);

  // Which subjects are currently being edited in Bulk Marks Entry
  const activeEntrySubjects =
    isSingleSubjectExam || selectedSubjectFilter === 'ALL'
      ? examSubjects
      : examSubjects.filter(s => s.name === selectedSubjectFilter).length > 0
      ? examSubjects.filter(s => s.name === selectedSubjectFilter)
      : examSubjects;

  const effectiveStudentId = examStudents.some(s => s.id === selectedStudentId)
    ? selectedStudentId
    : examStudents[0]?.id || '';

  const handleExamChange = (examId: string) => {
    setSelectedExamId(examId);
    const nextExam = exams.find(e => e.id === examId);
    if (nextExam?.subjectName && nextExam.subjectName !== 'ALL') {
      setSelectedSubjectFilter(nextExam.subjectName);
    } else {
      setSelectedSubjectFilter('ALL');
    }

    const nextStuds = getScopedStudents(nextExam);
    if (!nextStuds.some(s => s.id === selectedStudentId)) {
      setSelectedStudentId(nextStuds[0]?.id || '');
    }

    setMarksMatrix(buildMarksMatrix(examId));
    setIsSaved(false);
  };

  const handleMarkChange = (studentId: string, subjectName: string, val: string) => {
    const parsed = parseInt(val, 10);
    const num = Number.isNaN(parsed) ? 0 : Math.min(examMaxMarks, Math.max(0, parsed));
    setMarksMatrix(prev => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [subjectName]: num
      }
    }));
    setIsSaved(false);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !newExamName.trim()) return;

    const targetClass = newExamClass.trim() || 'ALL';
    const targetSection = targetClass === 'ALL' ? 'ALL' : (newExamSection.trim() || 'ALL');
    const targetSubject = newExamSubject.trim() || 'ALL';
    const safeMax = Math.max(1, Number(newExamMaxMarks) || 100);
    const safePass = Math.min(safeMax, Math.max(0, Number(newExamPassMarks) || 0));

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/exams', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'CREATE_EXAM',
          name: newExamName.trim(),
          type: newExamType,
          className: targetClass,
          sectionName: targetSection,
          subjectName: targetSubject,
          maxMarks: safeMax,
          passMarks: safePass,
          startDate: newExamStart,
          endDate: newExamEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Could not create examination.');
        return;
      }

      await refreshInstitution();
      const latestExams = erpStore.getExams(currentInstitution.id);
      setExams(latestExams);
      const createdId = String(data.exam?.id || latestExams[0]?.id || '');
      setSelectedExamId(createdId);
      setSelectedSubjectFilter(targetSubject !== 'ALL' ? targetSubject : 'ALL');

      const createdObj = latestExams.find(ex => ex.id === createdId);
      const nextStuds = getScopedStudents(createdObj);
      setSelectedStudentId(nextStuds[0]?.id || '');

      setMarksMatrix({});
      setIsSaved(false);
      setNewExamName('');
      setNewExamSection('ALL');
      setNewExamSubject('ALL');
      setIsCreateExamOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!selectedExam || isSubmitting) return;
    if (!confirm(`Delete examination "${selectedExam.name}"?`)) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/exams', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'DELETE_EXAM',
          examId: selectedExam.id,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not delete examination.');
        return;
      }
      await refreshInstitution();
      const latestExams = erpStore.getExams(currentInstitution.id);
      setExams(latestExams);
      const nextExam = latestExams[0];
      setSelectedExamId(nextExam?.id || '');
      if (nextExam) {
        setSelectedSubjectFilter(
          nextExam.subjectName && nextExam.subjectName !== 'ALL' ? nextExam.subjectName : 'ALL'
        );
        setMarksMatrix(buildMarksMatrix(nextExam.id));
      } else {
        setMarksMatrix({});
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveMarks = async () => {
    if (isSubmitting || !selectedExamId || activeEntrySubjects.length === 0 || examStudents.length === 0) return;

    setIsSubmitting(true);
    try {
      const newMarks: Omit<ExamMark, 'id'>[] = [];
      for (const s of examStudents) {
        for (const subj of activeEntrySubjects) {
          const score = marksMatrix[s.id]?.[subj.name] ?? 0;
          const pct = examMaxMarks > 0 ? (score / examMaxMarks) * 100 : 0;
          const { grade, isPass } = calculateGrade(pct);
          const passed = score >= examPassMarks && isPass;
          newMarks.push({
            institutionId: currentInstitution.id,
            examId: selectedExamId,
            studentId: s.id,
            studentName: `${s.firstName} ${s.lastName}`,
            className: s.className,
            subjectName: subj.name,
            maxMarks: examMaxMarks,
            passMarks: examPassMarks,
            marksObtained: score,
            grade,
            status: passed ? 'PASS' : 'FAIL'
          });
        }
      }

      const res = await fetch('/api/erp/exams', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'SAVE_MARKS',
          marks: newMarks,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to save marks.');
        return;
      }

      await refreshInstitution();
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentReportCard: ReportCard | null =
    effectiveStudentId && selectedExamId
      ? erpStore.getStudentReportCard(effectiveStudentId, selectedExamId)
      : null;

  const principalName =
    teachers.find(t => t.designation.toLowerCase().includes('principal'))?.fullName ||
    'Principal & Director';

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Examinations &amp; Report Cards</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create exams for specific classes, sections &amp; subjects, enter individual subject marks, and compute live percentages &amp; grades
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              if (!newExamClass && classes.length > 0) setNewExamClass(classes[0].name);
              setIsCreateExamOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create Exam</span>
          </button>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setActiveTab('MARKS_ENTRY')}
              className={`px-3.5 py-1.5 rounded-md transition-all ${
                activeTab === 'MARKS_ENTRY' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulk Marks Entry
            </button>
            <button
              onClick={() => setActiveTab('REPORT_CARDS')}
              className={`px-3.5 py-1.5 rounded-md transition-all ${
                activeTab === 'REPORT_CARDS' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Report Card Designer &amp; Print
            </button>
          </div>
        </div>
      </div>

      {/* 2. TAB 1: Bulk Marks Entry Sheet */}
      {activeTab === 'MARKS_ENTRY' && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700">Select Examination</label>
                {selectedExam && (
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 truncate max-w-[180px]" title={examScopeLabel}>
                      {examScopeLabel}
                    </span>
                    <button
                      type="button"
                      onClick={handleDeleteExam}
                      title="Delete selected exam"
                      className="text-slate-400 hover:text-rose-600 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <select
                value={selectedExamId}
                onChange={(e) => handleExamChange(e.target.value)}
                disabled={exams.length === 0}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none disabled:opacity-60"
              >
                {exams.length === 0 ? (
                  <option value="">No examinations created yet</option>
                ) : (
                  exams.map(e => (
                    <option key={e.id} value={e.id}>
                      {e.name} — {formatExamScope(e)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Subject Marks View {examTargetClass ? `(${examTargetClass})` : ''}
              </label>
              <select
                value={isSingleSubjectExam ? examSubjects[0]?.name || '' : selectedSubjectFilter}
                onChange={(e) => {
                  setSelectedSubjectFilter(e.target.value);
                  setIsSaved(false);
                }}
                disabled={examSubjects.length === 0 || isSingleSubjectExam}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none disabled:opacity-70 font-medium"
              >
                {examSubjects.length === 0 ? (
                  <option value="">No subjects added yet</option>
                ) : isSingleSubjectExam ? (
                  <option value={examSubjects[0]?.name || ''}>
                    {examSubjects[0]?.name} (Single Subject • Max {examMaxMarks})
                  </option>
                ) : (
                  <>
                    <option value="ALL">
                      All Subjects ({examSubjects.length} subjects • Individual Entry)
                    </option>
                    {examSubjects.map(subj => (
                      <option key={subj.id} value={subj.name}>
                        {subj.name} ({subj.code}) — Max {examMaxMarks}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={saveMarks}
                disabled={isSubmitting || !selectedExamId || activeEntrySubjects.length === 0 || examStudents.length === 0}
                className="w-full flex items-center justify-center gap-1.5 p-2 font-semibold text-xs rounded-lg bg-blue-700 text-white hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors shadow-xs"
              >
                {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>
                  {isSubmitting
                    ? 'Saving Marks...'
                    : isSaved
                    ? '✓ Marks Saved Successfully'
                    : `Save Marks (${examStudents.length} Students × ${activeEntrySubjects.length} Subject${activeEntrySubjects.length > 1 ? 's' : ''})`}
                </span>
              </button>
            </div>
          </div>

          {/* Marks Table or Empty State */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            {exams.length === 0 || examSubjects.length === 0 || examStudents.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 space-y-2">
                <p className="font-bold text-slate-700 text-sm">
                  {examTargetClass && students.length > 0 && examStudents.length === 0
                    ? `No Students Enrolled in ${examScopeLabel} Yet`
                    : 'Marks Entry Requires Exam, Subject & Students'}
                </p>
                <p>
                  Exam scope: <strong>{examScopeLabel}</strong> •{' '}
                  <strong>{exams.length}</strong> Exam(s) • <strong>{examSubjects.length}</strong> Subject(s) •{' '}
                  <strong>{examStudents.length}</strong> Matching Student(s).
                </p>
                {exams.length === 0 && (
                  <button
                    onClick={() => setIsCreateExamOpen(true)}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Create First Examination</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Roll Number</th>
                      <th className="py-3 px-4">Class &amp; Section</th>
                      {activeEntrySubjects.map(subj => (
                        <th key={subj.id} className="py-3 px-3 text-center min-w-[120px]">
                          <div>{subj.name}</div>
                          <div className="text-[10px] font-normal text-slate-400 lowercase">
                            (max {examMaxMarks})
                          </div>
                        </th>
                      ))}
                      <th className="py-3 px-4 text-center">Total</th>
                      <th className="py-3 px-4 text-center">Percentage</th>
                      <th className="py-3 px-4 text-center">Grade</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {examStudents.map((s) => {
                      const studentScores = activeEntrySubjects.map(
                        subj => marksMatrix[s.id]?.[subj.name] ?? 0
                      );
                      const totalObtained = studentScores.reduce((sum, val) => sum + val, 0);
                      const totalPossible = activeEntrySubjects.length * examMaxMarks;
                      const percentage =
                        totalPossible > 0
                          ? Number(((totalObtained / totalPossible) * 100).toFixed(1))
                          : 0;
                      const { grade, isPass } = calculateGrade(percentage);
                      const passedAllSubjects =
                        isPass && studentScores.every(sc => sc >= examPassMarks);

                      return (
                        <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            {s.firstName} {s.lastName}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-500">
                            {s.rollNumber}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">
                            {s.className} ({s.sectionName})
                          </td>
                          {activeEntrySubjects.map(subj => {
                            const score = marksMatrix[s.id]?.[subj.name] ?? 0;
                            return (
                              <td key={subj.id} className="py-3 px-3 text-center">
                                <input
                                  type="number"
                                  min="0"
                                  max={examMaxMarks}
                                  value={score}
                                  onChange={(e) =>
                                    handleMarkChange(s.id, subj.name, e.target.value)
                                  }
                                  aria-label={`${s.firstName} ${s.lastName} ${subj.name} marks`}
                                  className="w-20 p-1.5 text-center font-mono font-bold text-sm bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                                />
                              </td>
                            );
                          })}
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">
                            {totalObtained}/{totalPossible}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">
                            {percentage}%
                          </td>
                          <td className="py-3.5 px-4 text-center font-bold font-mono text-blue-700">
                            {grade}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                passedAllSubjects
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {passedAllSubjects ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. TAB 2: Configurable Report Card Generator */}
      {activeTab === 'REPORT_CARDS' && (
        <div className="space-y-4">
          {/* Student Selector Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700">Select Exam:</span>
              <select
                value={selectedExamId}
                onChange={(e) => handleExamChange(e.target.value)}
                disabled={exams.length === 0}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-medium"
              >
                {exams.length === 0 ? (
                  <option value="">No exams</option>
                ) : (
                  exams.map(e => (
                    <option key={e.id} value={e.id}>
                      {e.name} — {formatExamScope(e)}
                    </option>
                  ))
                )}
              </select>

              <span className="font-semibold text-slate-700">Select Student:</span>
              <select
                value={effectiveStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={examStudents.length === 0}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-medium"
              >
                {examStudents.length === 0 ? (
                  <option value="">No students in {examTargetClass || 'institution'}</option>
                ) : (
                  examStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.rollNumber}) — {s.className}
                    </option>
                  ))
                )}
              </select>
            </div>
            <button
              onClick={() => window.print()}
              disabled={!currentReportCard}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 disabled:bg-slate-300 transition-colors shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Official Report Card</span>
            </button>
          </div>

          {/* Printable Report Card Sheet */}
          {currentReportCard ? (
            <div className="bg-white p-8 rounded-xl border border-slate-300 shadow-md max-w-4xl mx-auto print:border-none print:shadow-none print:p-0 text-slate-800">
              {/* Institution Header */}
              <div className="text-center pb-4 border-b-2 border-slate-900">
                <h2 className="text-2xl font-bold font-headline text-slate-900 uppercase tracking-tight">
                  {currentInstitution.name}
                </h2>
                <p className="text-xs text-slate-600 font-semibold mt-0.5">
                  {currentInstitution.affiliationBoard} • Academic Session {currentReportCard.academicYear}
                </p>
                <p className="text-xs text-slate-500">
                  {currentInstitution.address.line1}, {currentInstitution.address.city}, {currentInstitution.address.state}
                </p>
                <div className="mt-2 inline-block px-4 py-1 bg-blue-900 text-white rounded text-xs font-bold uppercase tracking-wider">
                  Official Statement of Marks — {currentReportCard.examName}
                </div>
              </div>

              {/* Student Metadata Table */}
              <div className="grid grid-cols-2 gap-4 py-4 border-b border-slate-300 text-xs">
                <div>
                  <p><span className="text-slate-500">Student Name:</span> <strong className="text-slate-900">{currentReportCard.student.firstName} {currentReportCard.student.lastName}</strong></p>
                  <p className="mt-1"><span className="text-slate-500">Admission No:</span> <strong className="font-mono">{currentReportCard.student.admissionNumber}</strong></p>
                  <p className="mt-1"><span className="text-slate-500">Class &amp; Section:</span> <strong>{currentReportCard.student.className} ({currentReportCard.student.sectionName})</strong></p>
                </div>
                <div>
                  <p><span className="text-slate-500">Roll / Seat No:</span> <strong className="font-mono">{currentReportCard.student.rollNumber}</strong></p>
                  <p className="mt-1"><span className="text-slate-500">Father / Guardian:</span> <strong>{currentReportCard.student.parentName}</strong></p>
                  <p className="mt-1"><span className="text-slate-500">Term Attendance:</span> <strong className="text-emerald-700">{currentReportCard.attendancePercent}%</strong></p>
                </div>
              </div>

              {/* Subject Marks Table */}
              <table className="w-full text-xs text-left my-4 border border-slate-300">
                <thead className="bg-slate-100 text-slate-800 uppercase font-semibold border-b border-slate-300">
                  <tr>
                    <th className="py-2.5 px-3">Subject Name</th>
                    <th className="py-2.5 px-3 text-center">Maximum Marks</th>
                    <th className="py-2.5 px-3 text-center">Pass Marks</th>
                    <th className="py-2.5 px-3 text-center">Marks Obtained</th>
                    <th className="py-2.5 px-3 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {currentReportCard.subjectScores.map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{s.subject}</td>
                      <td className="py-2.5 px-3 text-center font-mono">{s.maxMarks}</td>
                      <td className="py-2.5 px-3 text-center font-mono">{s.passMarks}</td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900">{s.obtainedMarks}</td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-800">{s.grade}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold border-t-2 border-slate-400">
                    <td className="py-3 px-3 uppercase text-slate-900">Grand Total</td>
                    <td className="py-3 px-3 text-center font-mono">{currentReportCard.totalMax}</td>
                    <td className="py-3 px-3 text-center">-</td>
                    <td className="py-3 px-3 text-center font-mono text-blue-900 text-sm">{currentReportCard.totalObtained}</td>
                    <td className="py-3 px-3 text-center font-mono text-sm text-emerald-700">{currentReportCard.overallGrade}</td>
                  </tr>
                </tbody>
              </table>

              {/* Performance Summary Pill */}
              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-300 rounded-lg text-center text-xs my-4">
                <div>
                  <span className="text-slate-500 text-[10px]">Overall Percentage</span>
                  <p className="text-base font-bold font-mono text-blue-900">{currentReportCard.percentage}%</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Class Rank</span>
                  <p className="text-base font-bold font-mono text-emerald-700">Rank #{currentReportCard.rank}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Academic Result</span>
                  <p className="text-base font-bold text-emerald-700">
                    {currentReportCard.subjectScores.every(s => s.obtainedMarks >= s.passMarks) &&
                    currentReportCard.percentage >= 33
                      ? 'PASSED'
                      : 'NEEDS IMPROVEMENT'}
                  </p>
                </div>
              </div>

              {/* Remarks & Signatures */}
              <div className="pt-4 space-y-3 text-xs">
                <p><span className="font-semibold text-slate-700">Class Teacher Remarks:</span> <em>{currentReportCard.teacherRemarks}</em></p>
                <p><span className="font-semibold text-slate-700">Principal Remarks:</span> <em>{currentReportCard.principalRemarks}</em></p>
              </div>

              <div className="flex justify-between items-end pt-12 mt-6 text-xs text-slate-600">
                <div className="text-center">
                  <div className="w-32 border-b border-slate-400 pb-1 mb-1" />
                  <p className="font-semibold text-slate-800">Class Coordinator</p>
                </div>
                <div className="text-center">
                  <div className="w-32 border-b border-slate-400 pb-1 mb-1" />
                  <p className="font-semibold text-slate-800">Controller of Exams</p>
                </div>
                <div className="text-center">
                  <div className="w-36 border-b border-slate-400 pb-1 mb-1" />
                  <p className="font-semibold text-slate-900">{principalName}</p>
                  <p className="text-[10px] text-slate-500">Principal &amp; Director</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
              No exam marks recorded yet for this student &amp; examination. Please enter marks in the Bulk Marks Entry tab first.
            </div>
          )}
        </div>
      )}

      {/* Modal: Create New Examination */}
      {isCreateExamOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Create New Examination</h3>
                  <p className="text-[11px] text-slate-500">{currentInstitution.name}</p>
                </div>
              </div>
              <button onClick={() => setIsCreateExamOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Examination Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Unit Test 1 (2026) or Half-Yearly Exam"
                  value={newExamName}
                  onChange={(e) => setNewExamName(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Exam Type</label>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value as Examination['type'])}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="UNIT_TEST">Unit Test</option>
                    <option value="HALF_YEARLY">Half-Yearly / Mid-Term</option>
                    <option value="ANNUAL">Annual / Final Exam</option>
                    <option value="PRE_BOARD">Pre-Board / Mock Test</option>
                    <option value="MOCK_TEST">Coaching Mock Test</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="exam-target-subject" className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span>For Which Subject(s) *</span>
                  </label>
                  <select
                    id="exam-target-subject"
                    value={newExamSubject}
                    onChange={(e) => setNewExamSubject(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ALL">All Subjects (Individual Marks &amp; Overall %)</option>
                    {modalSubjectOptions.map(subj => (
                      <option key={subj.id} value={subj.name}>
                        {subj.name} ({subj.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="exam-target-class" className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    <span>For Which Class / Batch *</span>
                  </label>
                  {classes.length > 0 ? (
                    <select
                      id="exam-target-class"
                      value={newExamClass}
                      onChange={(e) => {
                        setNewExamClass(e.target.value);
                        setNewExamSection('ALL');
                        setNewExamSubject('ALL');
                      }}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {classes.map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                      <option value="ALL">All Classes (Common Exam)</option>
                    </select>
                  ) : (
                    <input
                      id="exam-target-class"
                      type="text"
                      value={newExamClass === 'ALL' ? '' : newExamClass}
                      onChange={(e) => setNewExamClass(e.target.value || 'ALL')}
                      placeholder="e.g. Class 10 (or leave blank for All)"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="exam-target-section" className="block font-semibold text-slate-700 mb-1">
                    For Which Section *
                  </label>
                  {newExamClass === 'ALL' ? (
                    <select
                      id="exam-target-section"
                      value="ALL"
                      disabled
                      className="w-full p-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-500 font-medium"
                    >
                      <option value="ALL">All Sections (All Classes)</option>
                    </select>
                  ) : modalClassSections.length > 0 ? (
                    <select
                      id="exam-target-section"
                      value={newExamSection}
                      onChange={(e) => setNewExamSection(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="ALL">All Sections ({newExamClass})</option>
                      {modalClassSections.map((secName) => (
                        <option key={secName} value={secName}>{secName}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="exam-target-section"
                      type="text"
                      value={newExamSection === 'ALL' ? '' : newExamSection}
                      onChange={(e) => setNewExamSection(e.target.value || 'ALL')}
                      placeholder="Leave blank for All Sections"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={newExamMaxMarks}
                    onChange={(e) => {
                      const nextMax = Math.max(1, Number(e.target.value) || 100);
                      setNewExamMaxMarks(nextMax);
                      setNewExamPassMarks(Math.round(nextMax * 0.4));
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pass Marks</label>
                  <input
                    type="number"
                    min="0"
                    max={newExamMaxMarks}
                    value={newExamPassMarks}
                    onChange={(e) => setNewExamPassMarks(Number(e.target.value) || 0)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newExamStart}
                    onChange={(e) => setNewExamStart(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={newExamEnd}
                    onChange={(e) => setNewExamEnd(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateExamOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-700 hover:bg-blue-600 text-white rounded-lg font-semibold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Creating Exam...' : 'Create Examination'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
