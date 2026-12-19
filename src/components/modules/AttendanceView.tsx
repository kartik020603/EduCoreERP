'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { Student, AttendanceRecord } from '@/types/erp.types';
import { 
  CalendarCheck, 
  Check, 
  X, 
  Clock, 
  Users, 
  Save, 
  Sparkles,
  Calendar,
  AlertCircle,
  Loader2
} from 'lucide-react';

export const AttendanceView: React.FC = () => {
  const { currentInstitution, currentUser, refreshInstitution } = useAuth();
  const classes = erpStore.getClasses(currentInstitution.id);

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClass, setSelectedClass] = useState(classes[0]?.name || '');
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'>>({});
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const classStudents = erpStore.getStudents(currentInstitution.id).filter(s => s.className === selectedClass);
    setStudents(classStudents);

    // Load existing records if any
    const existing = erpStore.getAttendance(currentInstitution.id, selectedDate, selectedClass);
    const initialMap: Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'> = {};

    classStudents.forEach(s => {
      const match = existing.find(e => e.studentId === s.id);
      initialMap[s.id] = match ? match.status : 'PRESENT';
    });

    setAttendanceMap(initialMap);
    setIsSaved(false);
  }, [currentInstitution.id, selectedClass, selectedDate]);

  const handleStatusChange = (studentId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED') => {
    setAttendanceMap(prev => ({ ...prev, [studentId]: status }));
    setIsSaved(false);
  };

  const markAllPresent = () => {
    const updated: Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'> = {};
    students.forEach(s => {
      updated[s.id] = 'PRESENT';
    });
    setAttendanceMap(updated);
    setIsSaved(false);
  };

  const saveAttendance = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const records: Omit<AttendanceRecord, 'id'>[] = students.map(s => ({
        institutionId: currentInstitution.id,
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        rollNumber: s.rollNumber,
        className: s.className,
        date: selectedDate,
        status: attendanceMap[s.id] || 'PRESENT',
        recordedBy: currentUser?.fullName || 'Staff'
      }));

      const res = await fetch('/api/erp/attendance', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          records,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not save attendance.');
        return;
      }

      await refreshInstitution();
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const presentCount = Object.values(attendanceMap).filter(v => v === 'PRESENT' || v === 'LATE').length;
  const absentCount = Object.values(attendanceMap).filter(v => v === 'ABSENT').length;
  const totalStudents = students.length;
  const attendanceRate = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Daily Attendance Tracker</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record class-wise turnout, absences & late arrivals with permanent audit trail
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={markAllPresent}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Mark All Present</span>
          </button>
          <button
            onClick={saveAttendance}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {isSaving ? 'Saving Attendance...' : isSaved ? '✓ Saved Successfully' : 'Save Attendance Register'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Control Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Attendance Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Class / Cohort</label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            disabled={classes.length === 0}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none disabled:opacity-60"
          >
            {classes.length === 0 ? (
              <option value="">No classes created yet</option>
            ) : (
              classes.map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))
            )}
          </select>
        </div>
        <div className="flex items-center justify-around bg-slate-50 border border-slate-200 rounded-lg p-2 text-center">
          <div>
            <span className="text-[10px] text-slate-400">Enrolled</span>
            <p className="font-bold text-slate-800 text-sm font-mono">{totalStudents}</p>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <span className="text-[10px] text-emerald-600 font-bold">Present</span>
            <p className="font-bold text-emerald-700 text-sm font-mono">{presentCount}</p>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <span className="text-[10px] text-red-600 font-bold">Absent</span>
            <p className="font-bold text-red-700 text-sm font-mono">{absentCount}</p>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <span className="text-[10px] text-blue-600 font-bold">Turnout</span>
            <p className="font-bold text-blue-800 text-sm font-mono">{attendanceRate}%</p>
          </div>
        </div>
      </div>

      {/* 3. Attendance Roster Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Roll Number</th>
                <th className="py-3 px-4">Historical %</th>
                <th className="py-3 px-4 text-center">Mark Status</th>
                <th className="py-3 px-4 text-right">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    {selectedClass ? `No students currently enrolled in ${selectedClass}.` : 'Create a class and enroll students to mark daily attendance.'}
                  </td>
                </tr>
              ) : (
                students.map((s) => {
                  const currentStatus = attendanceMap[s.id] || 'PRESENT';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs">
                            {s.firstName[0]}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{s.firstName} {s.lastName}</p>
                            <p className="text-[10px] text-slate-400">{s.parentName} ({s.parentPhone})</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                        {s.rollNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          s.attendancePercent >= 90 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                        }`}>
                          {s.attendancePercent}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(s.id, 'PRESENT')}
                            className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                              currentStatus === 'PRESENT'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-slate-600 hover:text-emerald-700'
                            }`}
                          >
                            Present (P)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(s.id, 'ABSENT')}
                            className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                              currentStatus === 'ABSENT'
                                ? 'bg-red-600 text-white shadow-xs'
                                : 'text-slate-600 hover:text-red-700'
                            }`}
                          >
                            Absent (A)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(s.id, 'LATE')}
                            className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                              currentStatus === 'LATE'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-slate-600 hover:text-amber-700'
                            }`}
                          >
                            Late (L)
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-400">
                        <span className="text-[11px] italic">Verified by {currentUser?.fullName || 'Staff'}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
