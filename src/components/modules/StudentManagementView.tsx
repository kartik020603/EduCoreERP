'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { Student } from '@/types/erp.types';
import { formatINR, rupeesToPaise } from '@/lib/finance';
import { StudentDocumentsVault } from '@/components/modules/StudentDocumentsVault';
import { 
  Search, 
  Plus, 
  Download, 
  Filter, 
  Eye, 
  Wallet, 
  FileSpreadsheet, 
  Phone, 
  CheckCircle,
  X,
  GraduationCap,
  KeyRound,
  EyeOff,
  Edit3,
  Trash2,
  Loader2
} from 'lucide-react';

interface StudentManagementViewProps {
  onOpenAdmissionModal: () => void;
  onOpenPaymentModal: (studentId: string) => void;
}

export const StudentManagementView: React.FC<StudentManagementViewProps> = ({
  onOpenAdmissionModal,
  onOpenPaymentModal
}) => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [editingCredStudent, setEditingCredStudent] = useState<Student | null>(null);
  const [credLoginId, setCredLoginId] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credError, setCredError] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editGender, setEditGender] = useState<Student['gender']>('MALE');
  const [editDob, setEditDob] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editRollNumber, setEditRollNumber] = useState('');
  const [editAdmissionNumber, setEditAdmissionNumber] = useState('');
  const [editClassName, setEditClassName] = useState('');
  const [editSectionName, setEditSectionName] = useState('');
  const [editParentName, setEditParentName] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editStatus, setEditStatus] = useState<Student['status']>('ACTIVE');
  const [editTotalFeeRupees, setEditTotalFeeRupees] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isSavingCreds, setIsSavingCreds] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);
  const [, setLocalTick] = useState(0);

  const openEditStudentModal = (s: Student) => {
    setEditingStudent(s);
    setEditFirstName(s.firstName);
    setEditLastName(s.lastName);
    setEditGender(s.gender);
    setEditDob(s.dob);
    setEditBloodGroup(s.bloodGroup || '');
    setEditCategory(s.category || 'General');
    setEditRollNumber(s.rollNumber);
    setEditAdmissionNumber(s.admissionNumber);
    setEditClassName(s.className);
    setEditSectionName(s.sectionName);
    setEditParentName(s.parentName);
    setEditParentPhone(s.parentPhone);
    setEditAddress(s.address);
    setEditStatus(s.status);
    setEditTotalFeeRupees(String(Math.round(s.totalFeePaise / 100)));
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || isSavingEdit) return;
    if (!editFirstName.trim() || !editLastName.trim() || !editClassName.trim() || !editParentName.trim() || !editParentPhone.trim()) {
      alert('Please fill in Student Name, Class, Parent Name, and Phone.');
      return;
    }

    const parsedTotalPaise = Math.max(editingStudent.paidFeePaise, rupeesToPaise(editTotalFeeRupees));
    const updatedBalancePaise = Math.max(0, parsedTotalPaise - editingStudent.paidFeePaise);

    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/erp/students/${editingStudent.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          gender: editGender,
          dob: editDob,
          bloodGroup: editBloodGroup.trim() || undefined,
          category: editCategory.trim() || 'General',
          rollNumber: editRollNumber.trim() || editingStudent.rollNumber,
          admissionNumber: editAdmissionNumber.trim() || editingStudent.admissionNumber,
          className: editClassName.trim(),
          sectionName: editSectionName.trim() || 'Section A',
          parentName: editParentName.trim(),
          parentPhone: editParentPhone.trim(),
          emergencyPhone: editParentPhone.trim(),
          address: editAddress.trim() || '-',
          status: editStatus,
          totalFeePaise: parsedTotalPaise,
          balanceFeePaise: updatedBalancePaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Could not update student record.');
        return;
      }

      await refreshInstitution();
      if (viewingStudent?.id === editingStudent.id) {
        const refreshed = erpStore.getStudentById(editingStudent.id);
        if (refreshed) setViewingStudent({ ...refreshed });
      }
      setEditingStudent(null);
      setLocalTick(t => t + 1);
    } catch {
      alert('Network error while saving student record.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openCredentialsModal = (s: Student) => {
    setEditingCredStudent(s);
    setCredLoginId(s.portalLoginId || s.admissionNumber);
    setCredPassword('');
    setCredError('');
    setShowCredPassword(false);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCredStudent || isSavingCreds) return;
    setCredError('');
    setIsSavingCreds(true);
    try {
      const res = await fetch(`/api/erp/students/${editingCredStudent.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'UPDATE_PORTAL_CREDENTIALS',
          portalLoginId: credLoginId,
          portalPassword: credPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCredError(data.error || 'Could not update login credentials.');
        return;
      }
      await refreshInstitution();
      if (viewingStudent?.id === editingCredStudent.id) {
        const refreshed = erpStore.getStudentById(editingCredStudent.id);
        if (refreshed) setViewingStudent({ ...refreshed });
      }
      setEditingCredStudent(null);
      setLocalTick(t => t + 1);
    } catch {
      setCredError('Network error while saving portal credentials.');
    } finally {
      setIsSavingCreds(false);
    }
  };

  const handleDeleteStudent = async (s: Student) => {
    if (deletingStudentId) return;
    if (!confirm(`Delete student "${s.firstName} ${s.lastName}" (${s.admissionNumber})? This permanently removes the student record.`)) {
      return;
    }
    setDeletingStudentId(s.id);
    try {
      const res = await fetch(`/api/erp/students/${s.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Could not delete student.');
        return;
      }
      if (viewingStudent?.id === s.id) setViewingStudent(null);
      await refreshInstitution();
      setLocalTick(t => t + 1);
    } catch {
      alert('Network error while deleting student.');
    } finally {
      setDeletingStudentId(null);
    }
  };

  const students = erpStore.getStudents(currentInstitution.id);
  const classes = erpStore.getClasses(currentInstitution.id);

  const filteredStudents = students.filter(s => {
    if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
    if (selectedStatus !== 'ALL' && s.status !== selectedStatus) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        s.firstName.toLowerCase().includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const exportCSV = () => {
    const headers = ['Admission No', 'Roll No', 'First Name', 'Last Name', 'Class', 'Section', 'Parent Name', 'Parent Phone', 'Total Fee (INR)', 'Paid (INR)', 'Balance (INR)', 'Attendance %'];
    const rows = filteredStudents.map(s => [
      s.admissionNumber,
      s.rollNumber,
      s.firstName,
      s.lastName,
      s.className,
      s.sectionName,
      `"${s.parentName}"`,
      s.parentPhone,
      (s.totalFeePaise / 100).toFixed(2),
      (s.paidFeePaise / 100).toFixed(2),
      (s.balanceFeePaise / 100).toFixed(2),
      `${s.attendancePercent}%`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${currentInstitution.slug}_students_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Student Admissions & Directory</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage student enrollment lifecycle, fee assignments, and academic records for {currentInstitution.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={onOpenAdmissionModal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Student Admission</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by student name, roll number (BCA-24-042), admission #..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white text-slate-900"
          />
        </div>

        {/* Class Filter */}
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none w-full md:w-48"
        >
          <option value="ALL">All Classes / Cohorts</option>
          {classes.map(c => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none w-full md:w-36"
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="TRANSFERRED">Transferred</option>
        </select>
      </div>

      {/* Students Roster Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Student & Roll No</th>
                <th className="py-3 px-4">Admission #</th>
                <th className="py-3 px-4">Class & Section</th>
                <th className="py-3 px-4">Parent / Guardian</th>
                <th className="py-3 px-4 text-right">Fee Balance</th>
                <th className="py-3 px-4 text-center">Attendance</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No student records matching your query.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0 text-xs">
                          {s.firstName.charAt(0)}{s.lastName.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{s.firstName} {s.lastName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{s.rollNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      <p>{s.admissionNumber}</p>
                      <p className="text-[10px] text-emerald-700 font-semibold">
                        ID: {s.portalLoginId || s.admissionNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800">{s.className}</p>
                      <p className="text-[10px] text-slate-400">{s.sectionName}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-800">{s.parentName}</p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                        <Phone className="w-2.5 h-2.5" />
                        <span>{s.parentPhone}</span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <p className="font-mono font-bold text-slate-900">
                        {formatINR(s.balanceFeePaise)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        of {formatINR(s.totalFeePaise)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.attendancePercent >= 90 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {s.attendancePercent}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setViewingStudent(s)}
                          title="View Complete Profile"
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEditStudentModal(s)}
                          title="Edit Student Information"
                          className="px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => openCredentialsModal(s)}
                          title="Manage Student Login ID & Password"
                          className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors flex items-center gap-1"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Login ID</span>
                        </button>
                        {s.balanceFeePaise > 0 && (
                          <button
                            onClick={() => onOpenPaymentModal(s.id)}
                            title="Collect Pending Fee"
                            className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors flex items-center gap-1"
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Collect</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deletingStudentId === s.id}
                          onClick={() => handleDeleteStudent(s)}
                          title="Delete Student"
                          className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors flex items-center gap-1 disabled:opacity-60 cursor-pointer"
                        >
                          {deletingStudentId === s.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          <span>{deletingStudentId === s.id ? 'Deleting...' : 'Delete'}</span>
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

      {/* Student Profile Drawer / Modal */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-700 text-white font-bold flex items-center justify-center text-sm">
                  {viewingStudent.firstName.charAt(0)}{viewingStudent.lastName.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">
                    {viewingStudent.firstName} {viewingStudent.lastName}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {viewingStudent.rollNumber} • {viewingStudent.admissionNumber}
                  </p>
                </div>
              </div>
              <button onClick={() => setViewingStudent(null)} className="p-1.5 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg">
                <div>
                  <span className="text-slate-400">Class & Section:</span>
                  <p className="font-bold text-slate-800">{viewingStudent.className} ({viewingStudent.sectionName})</p>
                </div>
                <div>
                  <span className="text-slate-400">Gender / DOB:</span>
                  <p className="font-bold text-slate-800">{viewingStudent.gender} • {viewingStudent.dob}</p>
                </div>
                <div>
                  <span className="text-slate-400">Blood Group / Category:</span>
                  <p className="font-bold text-slate-800">{viewingStudent.bloodGroup || 'N/A'} • {viewingStudent.category || 'General'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Admission Date:</span>
                  <p className="font-bold text-slate-800">{viewingStudent.admissionDate}</p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-1.5">Parent & Emergency Contact</h4>
                <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                  <p className="font-semibold text-slate-900">{viewingStudent.parentName}</p>
                  <p className="text-slate-600 font-mono">Phone: {viewingStudent.parentPhone}</p>
                  <p className="text-slate-600">Address: {viewingStudent.address}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="font-bold text-slate-800">Student Portal Login Credentials</h4>
                  <button
                    type="button"
                    onClick={() => openCredentialsModal(viewingStudent)}
                    className="text-[11px] font-semibold text-blue-700 hover:underline flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>Edit Login ID &amp; Password</span>
                  </button>
                </div>
                <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg grid grid-cols-2 gap-3 font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Student User ID</span>
                    <span className="font-bold text-slate-900">
                      {viewingStudent.portalLoginId || viewingStudent.admissionNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Portal Password</span>
                    <span className="font-semibold text-emerald-700">
                      Protected (scrypt hash)
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-1.5">Financial Ledger Status</h4>
                <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-lg text-center font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500">Total Billed</span>
                    <p className="font-bold text-slate-900">{formatINR(viewingStudent.totalFeePaise)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Paid to Date</span>
                    <p className="font-bold text-emerald-700">{formatINR(viewingStudent.paidFeePaise)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Pending Dues</span>
                    <p className="font-bold text-amber-700">{formatINR(viewingStudent.balanceFeePaise)}</p>
                  </div>
                </div>
              </div>

              <StudentDocumentsVault
                institutionId={currentInstitution.id}
                studentId={viewingStudent.id}
              />
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between gap-2">
              <button
                type="button"
                disabled={deletingStudentId === viewingStudent.id}
                onClick={() => handleDeleteStudent(viewingStudent)}
                className="px-3.5 py-2 font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {deletingStudentId === viewingStudent.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{deletingStudentId === viewingStudent.id ? 'Deleting...' : 'Delete Student'}</span>
              </button>
              <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => setViewingStudent(null)}
                className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const target = viewingStudent;
                  openEditStudentModal(target);
                }}
                className="px-4 py-2 font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Student</span>
              </button>
              {viewingStudent.balanceFeePaise > 0 && (
                <button
                  onClick={() => {
                    const sid = viewingStudent.id;
                    setViewingStudent(null);
                    onOpenPaymentModal(sid);
                  }}
                  className="px-4 py-2 font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg shadow-xs flex items-center gap-1.5"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Collect Dues ({formatINR(viewingStudent.balanceFeePaise)})</span>
                </button>
              )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Student Portal Credentials Modal */}
      {editingCredStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-300" />
                <div>
                  <h3 className="font-bold text-sm font-headline">Student Portal Credentials</h3>
                  <p className="text-[11px] text-slate-300">
                    {editingCredStudent.firstName} {editingCredStudent.lastName} ({editingCredStudent.className})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingCredStudent(null)}
                className="p-1 text-slate-400 hover:text-white rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCredentials} className="p-6 space-y-4 text-xs">
              {credError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {credError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Student User ID *
                </label>
                <input
                  type="text"
                  required
                  value={credLoginId}
                  onChange={(e) => setCredLoginId(e.target.value)}
                  placeholder="e.g. ADM-2024-0042 or custom ID"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Portal Password *
                </label>
                <div className="relative">
                  <input
                    type={showCredPassword ? 'text' : 'password'}
                    required
                    value={credPassword}
                    onChange={(e) => setCredPassword(e.target.value)}
                    placeholder="Minimum 4 characters"
                    className="w-full pl-3 pr-9 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCredPassword(!showCredPassword)}
                    className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-blue-700"
                    aria-label="Toggle password visibility"
                  >
                    {showCredPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCredStudent(null)}
                  className="px-4 py-2 rounded-lg font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCreds}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-white bg-blue-700 hover:bg-blue-600 shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSavingCreds && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSavingCreds ? 'Saving Credentials...' : 'Save Credentials'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Information Modal */}
      {editingStudent && (() => {
        const selectedClsObj = classes.find(c => c.name === editClassName);
        const editSections = selectedClsObj?.sections?.map(sec => typeof sec === 'string' ? sec : sec.name) || [];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
              <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-800">
                    <Edit3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm font-headline">
                      Edit Student Information
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Update personal, academic, guardian &amp; fee details for {editingStudent.firstName} {editingStudent.lastName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveStudentEdit} className="p-6 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                    <input
                      type="text"
                      required
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value as Student['gender'])}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Roll Number</label>
                    <input
                      type="text"
                      value={editRollNumber}
                      onChange={(e) => setEditRollNumber(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Admission #</label>
                    <input
                      type="text"
                      value={editAdmissionNumber}
                      onChange={(e) => setEditAdmissionNumber(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                    <input
                      type="text"
                      value={editBloodGroup}
                      onChange={(e) => setEditBloodGroup(e.target.value)}
                      placeholder="e.g. O+"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Category</label>
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Class / Course *</label>
                    {classes.length > 0 ? (
                      <select
                        value={editClassName}
                        onChange={(e) => {
                          setEditClassName(e.target.value);
                          const nextCls = classes.find(c => c.name === e.target.value);
                          const nextSecs = nextCls?.sections?.map(sec => sec.name) || [];
                          if (nextSecs.length > 0 && !nextSecs.includes(editSectionName)) {
                            setEditSectionName(nextSecs[0]);
                          }
                        }}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold focus:outline-none"
                      >
                        {!classes.some(c => c.name === editClassName) && editClassName && (
                          <option value={editClassName}>{editClassName}</option>
                        )}
                        {classes.map(c => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={editClassName}
                        onChange={(e) => setEditClassName(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Section</label>
                    {editSections.length > 0 ? (
                      <select
                        value={editSectionName}
                        onChange={(e) => setEditSectionName(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                      >
                        {!editSections.includes(editSectionName) && editSectionName && (
                          <option value={editSectionName}>{editSectionName}</option>
                        )}
                        {editSections.map(sec => (
                          <option key={sec} value={sec}>{sec}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={editSectionName}
                        onChange={(e) => setEditSectionName(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Enrollment Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as Student['status'])}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold focus:outline-none"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                      <option value="TRANSFERRED">TRANSFERRED</option>
                      <option value="ALUMNI">ALUMNI</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Father / Guardian Name *</label>
                    <input
                      type="text"
                      required
                      value={editParentName}
                      onChange={(e) => setEditParentName(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      value={editParentPhone}
                      onChange={(e) => setEditParentPhone(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Residential Address</label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Total Annual Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={Math.round(editingStudent.paidFeePaise / 100)}
                      value={editTotalFeeRupees}
                      onChange={(e) => setEditTotalFeeRupees(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingStudent(null)}
                    className="px-4 py-2 rounded-lg font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg font-semibold text-white bg-indigo-700 hover:bg-indigo-600 shadow-xs disabled:opacity-60 cursor-pointer"
                  >
                    {isSavingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSavingEdit ? 'Saving Changes...' : 'Save Student Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
