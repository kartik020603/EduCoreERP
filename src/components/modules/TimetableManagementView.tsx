'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { TimetableSlot, PeriodDefinition, Subject, Teacher } from '@/types/erp.types';
import { 
  Clock, 
  Plus, 
  AlertTriangle, 
  CheckCircle, 
  Calendar, 
  User, 
  MapPin, 
  X,
  Printer,
  Settings,
  Trash2,
  Coffee,
  BookOpen,
  Sliders,
  ChevronRight,
  Edit3,
  Loader2
} from 'lucide-react';

export const TimetableManagementView: React.FC = () => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const classes = erpStore.getClasses(currentInstitution.id);

  // Build Class + Section schedule options (e.g. "Class 10 — Section A")
  const scheduleOptions = classes.flatMap((c) => {
    if (c.sections && c.sections.length > 0) {
      return c.sections.map((sec: any) => {
        const secName = typeof sec === 'string' ? sec : sec.name;
        const secRoom = typeof sec === 'string' ? '' : sec.roomNumber || '';
        const secTeacher = typeof sec === 'string' ? '' : sec.classTeacherName || '';
        return {
          key: `${c.name}|||${secName}`,
          className: c.name,
          sectionName: secName,
          label: `${c.name} — ${secName}`,
          roomHint: secRoom,
          classTeacher: secTeacher
        };
      });
    }
    return [{
      key: `${c.name}|||`,
      className: c.name,
      sectionName: '',
      label: c.name,
      roomHint: '',
      classTeacher: ''
    }];
  });

  const [selectedScheduleKey, setSelectedScheduleKey] = useState(scheduleOptions[0]?.key || '');
  const activeSchedule = scheduleOptions.find(opt => opt.key === selectedScheduleKey) || scheduleOptions[0];
  const selectedClass = activeSchedule?.className || '';
  const selectedSection = activeSchedule?.sectionName || '';
  const selectedScheduleLabel = activeSchedule?.label || selectedClass;

  // View Mode: 'matrix' (Weekly Timetable) vs 'periods' (Period Configuration)
  const [viewMode, setViewMode] = useState<'matrix' | 'periods'>('matrix');

  // Synced store data
  const [periods, setPeriods] = useState<PeriodDefinition[]>(() => erpStore.getPeriods(currentInstitution.id));
  const [subjects, setSubjects] = useState<Subject[]>(() => erpStore.getSubjects(currentInstitution.id));
  const [teachers, setTeachers] = useState<Teacher[]>(() => erpStore.getTeachers(currentInstitution.id));
  const [, setSlotTick] = useState(0);

  // Modals state
  const [showAddSlotModal, setShowAddSlotModal] = useState(false);
  const [showAddPeriodModal, setShowAddPeriodModal] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);

  // Form states for Add Slot
  const [dayOfWeek, setDayOfWeek] = useState<TimetableSlot['dayOfWeek']>('MONDAY');
  const [selectedPeriodNum, setSelectedPeriodNum] = useState<number>(periods.find(p => !p.isBreak)?.periodNumber || 1);
  const [selectedSubject, setSelectedSubject] = useState(subjects[0]?.name || '');
  const [selectedTeacher, setSelectedTeacher] = useState(teachers[0]?.fullName || '');
  const [roomNumber, setRoomNumber] = useState('');

  // Form states for Add / Edit Period
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [newPeriodNumber, setNewPeriodNumber] = useState<number>(periods.length > 0 ? Math.max(...periods.map(p => p.periodNumber)) + 1 : 1);
  const [newPeriodName, setNewPeriodName] = useState('');
  const [newPeriodStartTime, setNewPeriodStartTime] = useState('');
  const [newPeriodEndTime, setNewPeriodEndTime] = useState('');
  const [newPeriodIsBreak, setNewPeriodIsBreak] = useState(false);

  const refreshData = () => {
    const latestPeriods = erpStore.getPeriods(currentInstitution.id);
    const latestSubjects = erpStore.getSubjects(currentInstitution.id);
    const latestTeachers = erpStore.getTeachers(currentInstitution.id);
    setPeriods(latestPeriods);
    setSubjects(latestSubjects);
    setTeachers(latestTeachers);
    setSlotTick(t => t + 1);
  };

  const timetableSlots = selectedClass
    ? erpStore.getTimetable(currentInstitution.id, selectedClass, selectedSection || undefined)
    : [];
  const days: TimetableSlot['dayOfWeek'][] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

  // Handle Add Timetable Slot
  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setConflictError(null);

    if (!selectedClass) {
      setConflictError('Please create a class first in Classes & Batches.');
      return;
    }
    if (!selectedSubject || !selectedTeacher) {
      setConflictError('Please select both a subject and a teacher.');
      return;
    }

    const periodDef = periods.find(p => p.periodNumber === Number(selectedPeriodNum));
    const timeRange = periodDef ? periodDef.timeRange : '09:00 AM - 10:00 AM';

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/timetable', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'ADD_SLOT',
          className: selectedClass,
          sectionName: selectedSection || undefined,
          dayOfWeek,
          periodNumber: Number(selectedPeriodNum),
          timeRange,
          subject: selectedSubject,
          teacherName: selectedTeacher,
          roomNumber,
          isBreak: false,
        }),
      });
      const result = await res.json();

      if (!res.ok || !result.success) {
        setConflictError(result.conflictError || result.error || 'Conflict detected! Teacher or Room is already booked for this period.');
      } else {
        await refreshInstitution();
        setShowAddSlotModal(false);
        setConflictError(null);
        refreshData();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await fetch('/api/erp/timetable', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'DELETE_SLOT',
          slotId,
        }),
      });
      await refreshInstitution();
      refreshData();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open modal for Add vs Edit Period
  const openAddPeriodModal = () => {
    setEditingPeriodId(null);
    setNewPeriodNumber(periods.length > 0 ? Math.max(...periods.map(p => p.periodNumber)) + 1 : 1);
    setNewPeriodName(`Period ${periods.length + 1}`);
    setNewPeriodStartTime('');
    setNewPeriodEndTime('');
    setNewPeriodIsBreak(false);
    setShowAddPeriodModal(true);
  };

  const openEditPeriodModal = (period: PeriodDefinition) => {
    setEditingPeriodId(period.id);
    setNewPeriodNumber(period.periodNumber);
    setNewPeriodName(period.name);
    const parts = period.timeRange.split(/\s*-\s*/);
    setNewPeriodStartTime(parts[0] || '');
    setNewPeriodEndTime(parts[1] || '');
    setNewPeriodIsBreak(period.isBreak);
    setShowAddPeriodModal(true);
  };

  // Handle Add or Edit Period
  const handleAddPeriodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const name = newPeriodName.trim() || (newPeriodIsBreak ? 'Break / Recess' : `Period ${newPeriodNumber}`);
    const timeRange = `${newPeriodStartTime.trim()} - ${newPeriodEndTime.trim()}`;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/timetable', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: editingPeriodId ? 'UPDATE_PERIOD' : 'ADD_PERIOD',
          periodId: editingPeriodId || undefined,
          periodNumber: Number(newPeriodNumber),
          name,
          timeRange,
          isBreak: newPeriodIsBreak,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not save period.');
        return;
      }

      await refreshInstitution();
      refreshData();
      setShowAddPeriodModal(false);
      setEditingPeriodId(null);
      setNewPeriodName('');
      setNewPeriodNumber(periods.length + 2);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePeriod = async (periodId: string, name: string) => {
    if (isSubmitting) return;
    if (confirm(`Delete ${name}? Any slot assigned to this period will not be displayed.`)) {
      setIsSubmitting(true);
      try {
        await fetch('/api/erp/timetable', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId: currentInstitution.id,
            action: 'DELETE_PERIOD',
            periodId,
          }),
        });
        await refreshInstitution();
        refreshData();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-headline text-slate-900">Timetable & Schedule Management</h1>
            <span className="text-xs bg-blue-100 text-blue-700 font-semibold px-2.5 py-0.5 rounded-full">
              {periods.length} Daily Periods Configured
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Commercial SaaS flexible schedules: Configure 5, 6, 8 or 9 periods per day, custom timings, recess/lunch breaks, and double-booking conflict prevention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'matrix' ? (
            <>
              <button
                onClick={() => setViewMode('periods')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
              >
                <Sliders className="w-3.5 h-3.5 text-slate-500" />
                <span>⚙ Configure Periods ({periods.length})</span>
              </button>

              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <button
                onClick={() => {
                  setConflictError(null);
                  const firstLecture = periods.find(p => !p.isBreak);
                  if (firstLecture) setSelectedPeriodNum(firstLecture.periodNumber);
                  const clsSubjects = subjects.filter(s => s.classes.includes(selectedClass));
                  if (clsSubjects.length > 0) {
                    setSelectedSubject(clsSubjects[0].name);
                    if (clsSubjects[0].assignedTeacherName) {
                      setSelectedTeacher(clsSubjects[0].assignedTeacherName);
                    }
                  } else {
                    setSelectedSubject('');
                  }
                  if (!selectedTeacher && teachers.length > 0) setSelectedTeacher(teachers[0].fullName);
                  setShowAddSlotModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Period Slot</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setViewMode('matrix')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Back to Timetable Matrix</span>
              </button>

              <button
                onClick={openAddPeriodModal}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add New Period</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* =========================================================================
          VIEW 1: TIMETABLE MATRIX
          ========================================================================= */}
      {viewMode === 'matrix' && (
        <>
          {/* Class & Section Selector & Conflict Engine Status */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-slate-700">Select Class Schedule:</span>
              <select
                value={activeSchedule?.key || ''}
                onChange={(e) => setSelectedScheduleKey(e.target.value)}
                disabled={scheduleOptions.length === 0}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold text-slate-900 disabled:opacity-60"
              >
                {scheduleOptions.length === 0 ? (
                  <option value="">No classes created yet</option>
                ) : (
                  scheduleOptions.map(opt => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))
                )}
              </select>
              {activeSchedule?.classTeacher && (
                <span className="px-2 py-1 rounded bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-medium">
                  Class Teacher: <strong>{activeSchedule.classTeacher}</strong>
                </span>
              )}
              {activeSchedule?.roomHint && (
                <span className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-[11px] font-mono">
                  {activeSchedule.roomHint}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Conflict Detection: <strong className="text-emerald-700 font-mono">ACTIVE (Teacher & Room Locks)</strong></span>
            </div>
          </div>

          {/* Dynamic Timetable Grid based on institution periods */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden p-6">
            {periods.length === 0 || classes.length === 0 ? (
              <div className="py-12 text-center space-y-3 text-xs">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <Clock className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 font-headline">
                  {periods.length === 0 ? 'No Daily Periods Configured Yet' : 'No Classes Created Yet'}
                </h3>
                <p className="text-slate-500 max-w-md mx-auto">
                  {periods.length === 0
                    ? 'Configure your institution’s daily bell schedule (e.g. 5, 8, or 9 periods + recess/lunch breaks) to build class timetables.'
                    : 'Create at least one class in Classes & Batches before assigning weekly lecture slots.'}
                </p>
                {periods.length === 0 && (
                  <button
                    onClick={() => setViewMode('periods')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>⚙ Configure Periods</span>
                  </button>
                )}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-center border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <th className="py-3 px-3 text-left w-24 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                      Day
                    </th>
                    {periods.map((p) => (
                      <th 
                        key={p.id} 
                        className={`py-3 px-2 min-w-[130px] ${
                          p.isBreak ? 'bg-amber-50/70 border-x border-amber-200' : ''
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1">
                          {p.isBreak && <Coffee className="w-3 h-3 text-amber-600" />}
                          <span className={`font-bold ${p.isBreak ? 'text-amber-800' : 'text-slate-800'}`}>
                            {p.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-normal block mt-0.5 font-mono">
                          {p.timeRange}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {days.map((day) => (
                    <tr key={day} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-3 text-left font-bold text-slate-900 bg-slate-50/60 font-mono sticky left-0 z-10 border-r border-slate-200">
                        {day.slice(0, 3)}
                      </td>

                      {periods.map((p) => {
                        if (p.isBreak) {
                          return (
                            <td key={p.id} className="py-3 px-2 bg-amber-50/30 border-x border-amber-100">
                              <div className="py-2 text-[10px] font-bold text-amber-700 bg-amber-100/50 rounded border border-amber-200">
                                {p.name}
                              </div>
                            </td>
                          );
                        }

                        const slot = timetableSlots.find(
                          s => s.dayOfWeek === day && s.periodNumber === p.periodNumber
                        );

                        return (
                          <td key={p.id} className="py-3 px-2">
                            {slot ? (
                              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-left shadow-2xs space-y-0.5 relative group">
                                <button
                                  onClick={() => handleDeleteSlot(slot.id)}
                                  className="absolute top-1.5 right-1.5 p-0.5 text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                  title="Remove slot"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                                <p className="font-bold text-blue-950 truncate text-[11px] pr-4">{slot.subject}</p>
                                <p className="text-[10px] text-slate-600 flex items-center gap-1">
                                  <User className="w-2.5 h-2.5 text-blue-600 shrink-0" />
                                  <span className="truncate">{slot.teacherName}</span>
                                </p>
                                <p className="text-[10px] text-slate-500 flex items-center gap-1 font-mono">
                                  <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                  <span>{slot.roomNumber}</span>
                                </p>
                              </div>
                            ) : (
                              <div className="p-3 border border-dashed border-slate-200 rounded-lg text-slate-300 text-[11px]">
                                Available
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </>
      )}

      {/* =========================================================================
          VIEW 2: PERIOD CONFIGURATION (DAILY BELL SCHEDULE)
          ========================================================================= */}
      {viewMode === 'periods' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold font-headline text-slate-900">
                Daily Bell Schedule & Period Definitions
              </h2>
              <p className="text-xs text-slate-500">
                Customize your institution's daily periods (e.g. 5, 6, 8, 9 periods), timings, lunch breaks, and assemblies.
              </p>
            </div>
            <button
              onClick={openAddPeriodModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add New Period</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4 w-20">Seq #</th>
                  <th className="py-3.5 px-4">Period Name</th>
                  <th className="py-3.5 px-4">Time Slot</th>
                  <th className="py-3.5 px-4">Period Type</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {periods.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No daily periods added yet. Click <strong>+ Add New Period</strong> to define Period 1, Period 2, Breaks, etc.
                    </td>
                  </tr>
                ) : (
                  periods.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      #{p.periodNumber}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{p.name}</div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {p.timeRange}
                    </td>

                    <td className="py-3.5 px-4">
                      {p.isBreak ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          <Coffee className="w-3 h-3" />
                          <span>Break / Recess</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                          <BookOpen className="w-3 h-3" />
                          <span>Lecture / Lab Period</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditPeriodModal(p)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Period"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeletePeriod(p.id, p.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Period"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: ADD TIMETABLE SLOT
          ========================================================================= */}
      {showAddSlotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-sm font-headline">
                Add Period Slot ({selectedScheduleLabel})
              </h3>
              <button 
                onClick={() => setShowAddSlotModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSlot} className="p-5 space-y-4 text-xs">
              {conflictError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold block">Schedule Conflict Detected!</strong>
                    <span>{conflictError}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Day of Week</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {days.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Period</label>
                  <select
                    value={selectedPeriodNum}
                    onChange={(e) => setSelectedPeriodNum(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {periods.filter(p => !p.isBreak).map(p => (
                      <option key={p.id} value={p.periodNumber}>
                        {p.name} ({p.timeRange})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject ({selectedClass})</label>
                {(() => {
                  const classSubjects = subjects.filter(s => s.classes.includes(selectedClass));
                  return (
                    <>
                      <select
                        value={selectedSubject}
                        onChange={(e) => {
                          setSelectedSubject(e.target.value);
                          const match = classSubjects.find(cs => cs.name === e.target.value);
                          if (match?.assignedTeacherName) {
                            setSelectedTeacher(match.assignedTeacherName);
                          }
                        }}
                        disabled={classSubjects.length === 0}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none disabled:opacity-60"
                      >
                        {classSubjects.length === 0 ? (
                          <option value="">No subjects assigned to {selectedClass} yet</option>
                        ) : (
                          classSubjects.map(s => (
                            <option key={s.id} value={s.name}>
                              {s.name} ({s.code})
                            </option>
                          ))
                        )}
                      </select>
                      {classSubjects.length === 0 && (
                        <p className="text-[10px] text-amber-600 mt-1">
                          Go to Classes & Batches → Manage Subjects on {selectedClass} to add subjects first.
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Faculty / Teacher</label>
                  <select
                    value={selectedTeacher}
                    onChange={(e) => setSelectedTeacher(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {teachers.map(t => (
                      <option key={t.id} value={t.fullName}>
                        {t.fullName} ({t.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Room / Lab</label>
                  <input
                    type="text"
                    required
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g. LT-105"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddSlotModal(false)}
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
                  <span>{isSubmitting ? 'Checking & Saving...' : 'Save & Check Conflicts'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: ADD NEW PERIOD (CUSTOM PERIODS 5, 8, 9, ETC.)
          ========================================================================= */}
      {showAddPeriodModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">
                    {editingPeriodId ? 'Edit Daily Period' : 'Add New Daily Period'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Institution: {currentInstitution.name}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowAddPeriodModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddPeriodSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Period Number / Order *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="15"
                    value={newPeriodNumber}
                    onChange={(e) => setNewPeriodNumber(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Order sequence (e.g. 6, 7, 8, 9)</p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Period Name / Label
                  </label>
                  <input
                    type="text"
                    placeholder={`e.g. Period ${newPeriodNumber}`}
                    value={newPeriodName}
                    onChange={(e) => setNewPeriodName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 02:00 PM"
                    value={newPeriodStartTime}
                    onChange={(e) => setNewPeriodStartTime(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Time</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 02:45 PM"
                    value={newPeriodEndTime}
                    onChange={(e) => setNewPeriodEndTime(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPeriodIsBreak}
                    onChange={(e) => setNewPeriodIsBreak(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-semibold text-slate-800">Is Recess / Lunch Break</span>
                    <p className="text-[10px] text-slate-500">
                      When checked, this period acts as an academic break and does not require teacher/subject assignment.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddPeriodModal(false)}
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
                  <span>{isSubmitting ? 'Saving...' : editingPeriodId ? 'Save Changes' : 'Create Period'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
