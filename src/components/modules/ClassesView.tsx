'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { AcademicClass, ClassSection, Subject, Teacher } from '@/types/erp.types';
import { 
  Layers, 
  Users, 
  BookOpen, 
  Plus, 
  Trash2, 
  UserCheck, 
  Building, 
  CheckCircle2, 
  X, 
  Edit3,
  BookmarkPlus,
  ShieldCheck,
  ChevronRight,
  GraduationCap,
  Loader2
} from 'lucide-react';

export const ClassesView: React.FC = () => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'classes' | 'subjects'>('classes');
  const [subjectClassFilter, setSubjectClassFilter] = useState<string>('ALL');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Local states synced with erpStore
  const [classes, setClasses] = useState<AcademicClass[]>(() => erpStore.getClasses(currentInstitution.id));
  const [subjects, setSubjects] = useState<Subject[]>(() => erpStore.getSubjects(currentInstitution.id));
  const [teachers, setTeachers] = useState<Teacher[]>(() => erpStore.getTeachers(currentInstitution.id));
  const students = erpStore.getStudents(currentInstitution.id);

  // Modals state
  const [isAddClassOpen, setIsAddClassOpen] = useState(false);
  const [isAddSectionOpen, setIsAddSectionOpen] = useState(false);
  const [selectedClassForSection, setSelectedClassForSection] = useState<AcademicClass | null>(null);

  const [isAssignTeacherOpen, setIsAssignTeacherOpen] = useState(false);
  const [targetClassId, setTargetClassId] = useState<string>('');
  const [targetSectionId, setTargetSectionId] = useState<string>('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');

  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);

  // Form states
  const [newClassName, setNewClassName] = useState('');
  const [newClassSections, setNewClassSections] = useState('');

  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionRoom, setNewSectionRoom] = useState('');
  const [newSectionCapacity, setNewSectionCapacity] = useState(60);
  const [newSectionTeacher, setNewSectionTeacher] = useState('');

  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjType, setNewSubjType] = useState<'THEORY' | 'PRACTICAL' | 'ELECTIVE'>('THEORY');
  const [newSubjClass, setNewSubjClass] = useState(classes[0]?.name || '');
  const [newSubjTeacherId, setNewSubjTeacherId] = useState('');

  const refreshData = () => {
    const latestClasses = erpStore.getClasses(currentInstitution.id);
    setClasses(latestClasses);
    setSubjects(erpStore.getSubjects(currentInstitution.id));
    setTeachers(erpStore.getTeachers(currentInstitution.id));
    if (!newSubjClass && latestClasses.length > 0) {
      setNewSubjClass(latestClasses[0].name);
    }
  };

  const postAcademicAction = async (payload: Record<string, unknown>) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/academics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ institutionId: currentInstitution.id, ...payload }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Operation failed.');
      }
      await refreshInstitution();
      refreshData();
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Handlers for Classes & Sections ---
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;

    const sectionsArr = newClassSections
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    try {
      await postAcademicAction({
        action: 'CREATE_CLASS',
        name: newClassName.trim(),
        sectionNames: sectionsArr.length > 0 ? sectionsArr : ['Section A'],
      });
      setNewClassName('');
      setNewClassSections('');
      setIsAddClassOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to create class.');
    }
  };

  const handleOpenAddSection = (cls: AcademicClass) => {
    setSelectedClassForSection(cls);
    setNewSectionName('');
    setNewSectionRoom('');
    setNewSectionCapacity(40);
    setNewSectionTeacher('');
    setIsAddSectionOpen(true);
  };

  const handleAddSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassForSection || !newSectionName.trim()) return;

    try {
      await postAcademicAction({
        action: 'ADD_SECTION',
        classId: selectedClassForSection.id,
        sectionName: newSectionName.trim(),
        roomNumber: newSectionRoom,
        capacity: newSectionCapacity,
        classTeacherName: newSectionTeacher || undefined,
      });
      setIsAddSectionOpen(false);
      setSelectedClassForSection(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to add section.');
    }
  };

  const handleOpenAssignTeacher = (classId: string, sectionId: string, currentTeacherId?: string) => {
    setTargetClassId(classId);
    setTargetSectionId(sectionId);
    setSelectedTeacherId(currentTeacherId || (teachers[0]?.id || ''));
    setIsAssignTeacherOpen(true);
  };

  const handleSaveClassTeacher = async () => {
    if (!targetClassId || !targetSectionId || !selectedTeacherId) return;
    const teacher = teachers.find(t => t.id === selectedTeacherId);
    if (teacher) {
      await postAcademicAction({
        action: 'ASSIGN_CLASS_TEACHER',
        classId: targetClassId,
        sectionId: targetSectionId,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
      });
    }
    setIsAssignTeacherOpen(false);
  };

  const handleDeleteClass = async (classId: string, className: string) => {
    if (confirm(`Are you sure you want to delete class ${className}? All associated section configurations will be removed.`)) {
      await postAcademicAction({ action: 'DELETE_CLASS', classId });
    }
  };

  const handleDeleteSection = async (classId: string, sectionId: string, sectionName: string) => {
    if (confirm(`Remove ${sectionName}?`)) {
      await postAcademicAction({ action: 'DELETE_SECTION', classId, sectionId });
    }
  };

  // --- Handlers for Subjects ---
  const openManageSubjectsForClass = (clsName: string) => {
    setSubjectClassFilter(clsName);
    setNewSubjClass(clsName);
    setActiveSubTab('subjects');
  };

  const openAddSubjectModal = (preferredClass?: string) => {
    const targetCls =
      preferredClass && preferredClass !== 'ALL'
        ? preferredClass
        : subjectClassFilter !== 'ALL'
        ? subjectClassFilter
        : classes[0]?.name || '';
    setNewSubjClass(targetCls);
    setIsAddSubjectOpen(true);
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim() || !newSubjCode.trim()) return;
    if (classes.length > 0 && !newSubjClass) {
      alert('Please select the specific class for this subject.');
      return;
    }

    const teacher = teachers.find(t => t.id === newSubjTeacherId);

    try {
      await postAcademicAction({
        action: 'CREATE_SUBJECT',
        name: newSubjName.trim(),
        code: newSubjCode.trim(),
        type: newSubjType,
        classes: newSubjClass ? [newSubjClass] : [],
        assignedTeacherId: teacher?.id,
        assignedTeacherName: teacher?.fullName,
      });
      setNewSubjName('');
      setNewSubjCode('');
      setNewSubjTeacherId('');
      setIsAddSubjectOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to create subject.');
    }
  };

  const handleDeleteSubject = async (id: string, name: string) => {
    if (confirm(`Delete subject "${name}"?`)) {
      await postAcademicAction({ action: 'DELETE_SUBJECT', subjectId: id });
    }
  };

  const filteredSubjects =
    subjectClassFilter === 'ALL'
      ? subjects
      : subjects.filter(s => s.classes.includes(subjectClassFilter));

  const handleSubjectTeacherChange = async (subjectId: string, teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    if (teacher) {
      await postAcademicAction({
        action: 'ASSIGN_SUBJECT_TEACHER',
        subjectId,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Primary Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Classes, Sections & Subjects</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure academic grade levels, sections with student capacity, assigned class teachers, and subject curriculum.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddClassOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add New Class</span>
          </button>
          <button
            onClick={() => openAddSubjectModal()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>
              {subjectClassFilter !== 'ALL' && activeSubTab === 'subjects'
                ? `+ Add Subject to ${subjectClassFilter}`
                : '+ Add Subject'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Sub-Tabs Bar */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveSubTab('classes')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'classes'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Classes & Sections ({classes.length})</span>
        </button>

        <button
          onClick={() => {
            setSubjectClassFilter('ALL');
            setActiveSubTab('subjects');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'subjects'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Subjects & Curriculum ({subjects.length})</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: CLASSES & SECTIONS
          ========================================================================= */}
      {activeSubTab === 'classes' && (
        classes.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 font-headline">No Classes or Batches Created Yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Start configuring your institution&apos;s academic structure by adding classes (e.g. Class 10, BCA 1st Year, NEET Batch) and sections.
            </p>
            <button
              onClick={() => setIsAddClassOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create First Class</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => {
            const enrolled = students.filter(s => s.className === cls.name).length || cls.studentCount;
            const sectionsCount = cls.sections ? cls.sections.length : 0;

            return (
              <div 
                key={cls.id} 
                className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between"
              >
                {/* Class Card Header */}
                <div className="p-5 border-b border-slate-100">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-blue-50 text-blue-700">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-base font-headline">{cls.name}</h3>
                        <p className="text-[11px] text-slate-500">{sectionsCount} Active Sections</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                        {enrolled} Students
                      </span>
                      <button
                        onClick={() => handleDeleteClass(cls.id, cls.name)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors"
                        title="Delete Class"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sections List */}
                <div className="p-5 space-y-3 flex-1 bg-slate-50/50">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <span>Sections & Class Teachers:</span>
                    <button
                      onClick={() => handleOpenAddSection(cls)}
                      className="text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 text-[11px] lowercase first-letter:uppercase"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Section</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {cls.sections && cls.sections.length > 0 ? (
                      cls.sections.map((sec: any) => {
                        const secName = typeof sec === 'string' ? sec : sec.name;
                        const room = typeof sec === 'string' ? 'LT-101' : sec.roomNumber || 'Room 101';
                        const cap = typeof sec === 'string' ? 60 : sec.capacity || 60;
                        const teacherName = typeof sec === 'string' ? undefined : sec.classTeacherName;
                        const teacherId = typeof sec === 'string' ? undefined : sec.classTeacherId;
                        const secId = typeof sec === 'string' ? sec : sec.id;

                        return (
                          <div 
                            key={secId} 
                            className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-800 text-xs">{secName}</span>
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                  {room}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  (Cap: {cap})
                                </span>
                              </div>

                              <button
                                onClick={() => handleDeleteSection(cls.id, secId, secName)}
                                className="text-slate-300 hover:text-rose-500 p-0.5"
                                title="Remove Section"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Class Teacher Badge & Assign CTA */}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                                {teacherName ? (
                                  <span className="font-medium text-slate-800">{teacherName}</span>
                                ) : (
                                  <span className="text-amber-600 font-medium italic">No Class Teacher</span>
                                )}
                              </div>

                              <button
                                onClick={() => handleOpenAssignTeacher(cls.id, secId, teacherId)}
                                className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                                <span>{teacherName ? 'Change' : 'Assign'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-xs text-slate-400">
                        No sections created yet. Click "+ Add Section" above.
                      </div>
                    )}
                  </div>
                </div>

                {/* Class Card Footer */}
                <div className="p-3 bg-white border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Curriculum: {subjects.filter(s => s.classes.includes(cls.name)).length || cls.subjects?.length || 0} Subjects</span>
                  <button 
                    onClick={() => openManageSubjectsForClass(cls.name)}
                    className="text-blue-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    <span>Manage Subjects</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )
      )}

      {/* =========================================================================
          TAB 2: SUBJECTS & CURRICULUM
          ========================================================================= */}
      {activeSubTab === 'subjects' && (
        <div className="space-y-4">
          {/* Class Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700">Filter by Class:</span>
              <select
                value={subjectClassFilter}
                onChange={(e) => {
                  setSubjectClassFilter(e.target.value);
                  if (e.target.value !== 'ALL') setNewSubjClass(e.target.value);
                }}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold text-slate-900"
              >
                <option value="ALL">All Classes ({subjects.length} Subjects)</option>
                {classes.map(cls => (
                  <option key={cls.id} value={cls.name}>
                    {cls.name} ({subjects.filter(s => s.classes.includes(cls.name)).length} Subjects)
                  </option>
                ))}
              </select>

              {subjectClassFilter !== 'ALL' && (
                <button
                  onClick={() => setActiveSubTab('classes')}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  ← Back to All Classes
                </button>
              )}
            </div>

            <button
              onClick={() => openAddSubjectModal()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {subjectClassFilter !== 'ALL'
                  ? `+ Add Subject to ${subjectClassFilter}`
                  : '+ Add Subject'}
              </span>
            </button>
          </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4">Subject Name & Code</th>
                  <th className="py-3.5 px-4">Subject Type</th>
                  <th className="py-3.5 px-4">Applicable Classes</th>
                  <th className="py-3.5 px-4">Assigned Subject Teacher</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <p className="font-semibold text-slate-600 mb-1">
                        {subjectClassFilter !== 'ALL'
                          ? `No subjects added to ${subjectClassFilter} yet`
                          : 'No subjects added yet'}
                      </p>
                      <p className="text-xs mb-3">
                        {subjectClassFilter !== 'ALL'
                          ? `Add subjects specifically for ${subjectClassFilter} and assign a faculty member.`
                          : 'Create subjects and assign them to specific classes and faculty members.'}
                      </p>
                      <button
                        onClick={() => openAddSubjectModal()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {subjectClassFilter !== 'ALL'
                            ? `+ Add Subject to ${subjectClassFilter}`
                            : '+ Add First Subject'}
                        </span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredSubjects.map((subj) => (
                  <tr key={subj.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{subj.name}</div>
                      <div className="text-[11px] font-mono text-blue-600 font-medium">
                        {subj.code}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        subj.type === 'PRACTICAL'
                          ? 'bg-purple-100 text-purple-800'
                          : subj.type === 'ELECTIVE'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {subj.type}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {subj.classes.map((clsName, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700"
                          >
                            {clsName}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <select
                          value={subj.assignedTeacherId || ''}
                          onChange={(e) => handleSubjectTeacherChange(subj.id, e.target.value)}
                          className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        >
                          <option value="">-- Assign Teacher --</option>
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName} ({t.department})
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDeleteSubject(subj.id, subj.name)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: ADD NEW CLASS
          ========================================================================= */}
      {isAddClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-600 text-white">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Add New Academic Class</h3>
                  <p className="text-[11px] text-slate-500">Institution: {currentInstitution.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddClassOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Class / Course Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BCA 1st Year, Class 10th CBSE, NEET Batch A"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Sections (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="Section A, Section B, Section C"
                  value={newClassSections}
                  onChange={(e) => setNewClassSections(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  You can configure individual rooms, capacity, and class teachers for each section after creation.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddClassOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Creating...' : 'Create Class'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: ADD SECTION TO CLASS
          ========================================================================= */}
      {isAddSectionOpen && selectedClassForSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-slate-900 text-sm font-headline">
                  Add Section to {selectedClassForSection.name}
                </h3>
                <p className="text-[11px] text-slate-500">Specify room, capacity, and Class Teacher</p>
              </div>
              <button
                onClick={() => setIsAddSectionOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSectionSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Section Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Section C"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Room Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. LT-103"
                    value={newSectionRoom}
                    onChange={(e) => setNewSectionRoom(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Capacity
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="200"
                    value={newSectionCapacity}
                    onChange={(e) => setNewSectionCapacity(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Class Teacher
                </label>
                <select
                  value={newSectionTeacher}
                  onChange={(e) => setNewSectionTeacher(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">-- None (Assign Later) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.fullName}>
                      {t.fullName} ({t.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddSectionOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Adding Section...' : 'Add Section'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: ASSIGN / CHANGE CLASS TEACHER
          ========================================================================= */}
      {isAssignTeacherOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-600 text-white">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Assign Class Teacher</h3>
                  <p className="text-[11px] text-slate-500">Select faculty member for section</p>
                </div>
              </div>
              <button
                onClick={() => setIsAssignTeacherOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Select Registered Teacher:
                </label>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {teachers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
                      No teachers registered yet. Please register teachers in the <strong>Faculty & Teachers</strong> tab first.
                    </div>
                  ) : (
                    teachers.map((t) => (
                    <label
                      key={t.id}
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        selectedTeacherId === t.id
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="selectedTeacher"
                          value={t.id}
                          checked={selectedTeacherId === t.id}
                          onChange={() => setSelectedTeacherId(t.id)}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <div>
                          <div className="font-bold text-slate-900 text-xs">{t.fullName}</div>
                          <div className="text-[10px] text-slate-500">{t.designation} • {t.department}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">{t.employeeId}</span>
                    </label>
                  ))
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAssignTeacherOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveClassTeacher}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                >
                  Save Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: ADD NEW SUBJECT
          ========================================================================= */}
      {isAddSubjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-600 text-white">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Add New Subject</h3>
                  <p className="text-[11px] text-slate-500">Curriculum & Course Assignment</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddSubjectOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Software Engineering, Advanced Physics"
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BCA-301, PHY-12"
                    value={newSubjCode}
                    onChange={(e) => setNewSubjCode(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Type
                  </label>
                  <select
                    value={newSubjType}
                    onChange={(e) => setNewSubjType(e.target.value as any)}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="THEORY">Theory</option>
                    <option value="PRACTICAL">Practical / Lab</option>
                    <option value="ELECTIVE">Elective</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Academic Class *
                </label>
                <select
                  required={classes.length > 0}
                  value={newSubjClass}
                  onChange={(e) => setNewSubjClass(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  {classes.length === 0 ? (
                    <option value="">No classes created yet — create a class first</option>
                  ) : (
                    <>
                      <option value="">-- Select Class --</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.name}>
                          {cls.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {classes.length === 0 && (
                  <p className="text-[10px] text-amber-600 mt-1">
                    Create a class first, then click Manage Subjects on that class card to add subjects directly to it.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Subject Teacher
                </label>
                <select
                  value={newSubjTeacherId}
                  onChange={(e) => setNewSubjTeacherId(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">-- None (Assign Later) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddSubjectOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Adding Subject...' : 'Add Subject'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
