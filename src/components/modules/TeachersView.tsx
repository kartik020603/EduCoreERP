'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { Teacher } from '@/types/erp.types';
import { 
  UserCheck, 
  Plus, 
  Search, 
  Filter, 
  Mail, 
  Phone, 
  BookOpen, 
  Layers, 
  Award, 
  Trash2, 
  Building, 
  Briefcase,
  CheckCircle2, 
  GraduationCap,
  X,
  Calendar,
  Sparkles,
  Loader2
} from 'lucide-react';

export const TeachersView: React.FC = () => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [teachers, setTeachers] = useState<Teacher[]>(() => erpStore.getTeachers(currentInstitution.id));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingTeacherId, setDeletingTeacherId] = useState<string | null>(null);

  useEffect(() => {
    setTeachers(erpStore.getTeachers(currentInstitution.id));
  }, [currentInstitution]);

  const classes = erpStore.getClasses(currentInstitution.id);
  const subjects = erpStore.getSubjects(currentInstitution.id);

  // Form state for new teacher registration (clean manual entry)
  const [formData, setFormData] = useState({
    fullName: '',
    employeeId: `EMP-${currentInstitution.slug.toUpperCase()}-${String(teachers.length + 1).padStart(3, '0')}`,
    email: '',
    phone: '',
    gender: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    designation: '',
    department: '',
    qualification: '',
    joiningDate: new Date().toISOString().split('T')[0],
    assignedSubjects: '',
    assignedClasses: ''
  });

  const existingDesignations = Array.from(new Set(teachers.map(t => t.designation).filter(Boolean)));
  const existingDepartments = Array.from(new Set(teachers.map(t => t.department).filter(Boolean)));

  const refreshTeachers = () => {
    setTeachers(erpStore.getTeachers(currentInstitution.id));
  };

  const departments = ['ALL', ...Array.from(new Set(teachers.map(t => t.department)))];

  const filteredTeachers = teachers.filter(t => {
    const matchesSearch = 
      t.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.department.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesDept = selectedDept === 'ALL' || t.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const handleRegisterTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.fullName || !formData.email || !formData.phone) {
      alert('Please fill all required fields');
      return;
    }

    const subjectsArr = formData.assignedSubjects
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const classesArr = formData.assignedClasses
      .split(',')
      .map(c => c.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/academics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'REGISTER_TEACHER',
          employeeId: formData.employeeId,
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          gender: formData.gender,
          designation: formData.designation,
          department: formData.department,
          qualification: formData.qualification,
          joiningDate: formData.joiningDate,
          assignedSubjects: subjectsArr,
          assignedClasses: classesArr,
          status: 'ACTIVE',
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not register teacher.');
        return;
      }

      await refreshInstitution();
      refreshTeachers();
      setIsRegisterOpen(false);

      // Reset form
      setFormData({
        fullName: '',
        employeeId: `EMP-${currentInstitution.slug.toUpperCase()}-${String(teachers.length + 2).padStart(3, '0')}`,
        email: '',
        phone: '',
        gender: 'MALE',
        designation: '',
        department: '',
        qualification: '',
        joiningDate: new Date().toISOString().split('T')[0],
        assignedSubjects: '',
        assignedClasses: ''
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTeacher = async (id: string, name: string) => {
    if (deletingTeacherId) return;
    if (!confirm(`Are you sure you want to remove ${name} from the faculty roster?`)) return;
    setDeletingTeacherId(id);
    try {
      const res = await fetch('/api/erp/academics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'DELETE_TEACHER',
          teacherId: id,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not delete teacher.');
        return;
      }
      await refreshInstitution();
      refreshTeachers();
    } finally {
      setDeletingTeacherId(null);
    }
  };

  // Stats calculation
  const totalFaculty = teachers.length;
  const activeFaculty = teachers.filter(t => t.status === 'ACTIVE').length;
  const uniqueDepts = new Set(teachers.map(t => t.department)).size;

  return (
    <div className="space-y-6">
      {/* 1. Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-headline text-slate-900">Faculty & Teachers Management</h1>
            <span className="text-xs bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full">
              {totalFaculty} Registered
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Register teachers, assign designations, departments, academic subjects, and class teacher roles.
          </p>
        </div>

        <button
          onClick={() => setIsRegisterOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Register New Teacher</span>
        </button>
      </div>

      {/* 2. Quick KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Total Teaching Staff</div>
            <div className="text-lg font-bold text-slate-900">{totalFaculty} Teachers</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Active On Duty</div>
            <div className="text-lg font-bold text-emerald-700">{activeFaculty} Active</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Academic Departments</div>
            <div className="text-lg font-bold text-purple-700">{uniqueDepts} Departments</div>
          </div>
        </div>
      </div>

      {/* 3. Search and Department Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search teacher by name, ID, or subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-500">Department:</span>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === 'ALL' ? 'All Departments' : d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Faculty Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Teacher & Employee ID</th>
                <th className="py-3.5 px-4">Designation & Department</th>
                <th className="py-3.5 px-4">Qualification</th>
                <th className="py-3.5 px-4">Contact Details</th>
                <th className="py-3.5 px-4">Assigned Subjects</th>
                <th className="py-3.5 px-4">Assigned Classes</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-slate-600 mb-1">No teachers registered yet</p>
                    <p className="text-xs mb-3">Add your institution&apos;s faculty members to assign class teachers, subjects, and timetables.</p>
                    <button
                      onClick={() => setIsRegisterOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Register First Teacher</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => {
                const initials = teacher.fullName
                  .split(' ')
                  .map(n => n[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();

                return (
                  <tr key={teacher.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                          {initials}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{teacher.fullName}</div>
                          <div className="text-[11px] font-mono text-blue-600 font-medium">
                            {teacher.employeeId}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">{teacher.designation}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building className="w-3 h-3 text-slate-400" />
                        <span>{teacher.department}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-700 flex items-center gap-1">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{teacher.qualification}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Joined {teacher.joiningDate}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Mail className="w-3 h-3 text-slate-400" />
                        <span className="truncate max-w-[140px]">{teacher.email}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{teacher.phone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {teacher.assignedSubjects.length > 0 ? (
                          teacher.assignedSubjects.map((subj, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100"
                            >
                              {subj}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Not assigned</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-[160px]">
                        {teacher.assignedClasses.length > 0 ? (
                          teacher.assignedClasses.map((cls, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700"
                            >
                              {cls}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Not assigned</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        teacher.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {teacher.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingTeacherId === teacher.id}
                        onClick={() => handleDeleteTeacher(teacher.id, teacher.fullName)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
                        title="Delete Teacher"
                      >
                        {deletingTeacherId === teacher.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                        <span>{deletingTeacherId === teacher.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Register New Teacher Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-600 text-white">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Register New Faculty Member</h3>
                  <p className="text-[11px] text-slate-500">Institution: {currentInstitution.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsRegisterOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRegisterTeacher} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Rajesh Khanna"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Employee ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="teacher@institution.edu.in"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    list="institution-designations"
                    placeholder="e.g. PGT Maths, Lecturer"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <datalist id="institution-designations">
                    {existingDesignations.map((des, idx) => (
                      <option key={idx} value={des} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department *
                  </label>
                  <input
                    type="text"
                    required
                    list="institution-departments"
                    placeholder="e.g. Science, Mathematics"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <datalist id="institution-departments">
                    {existingDepartments.map((dept, idx) => (
                      <option key={idx} value={dept} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Highest Qualification
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ph.D (CSE), M.Tech, MCA"
                    value={formData.qualification}
                    onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Subjects (comma-separated, optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mathematics, Physics"
                  value={formData.assignedSubjects}
                  onChange={(e) => setFormData({ ...formData, assignedSubjects: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                {subjects.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {subjects.map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          const current = formData.assignedSubjects.split(',').map(x => x.trim()).filter(Boolean);
                          if (!current.includes(s.name)) {
                            setFormData({ ...formData, assignedSubjects: [...current, s.name].join(', ') });
                          }
                        }}
                        className="px-2 py-0.5 text-[10px] rounded bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                      >
                        + {s.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Classes (comma-separated, optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Class 10, Class 12"
                  value={formData.assignedClasses}
                  onChange={(e) => setFormData({ ...formData, assignedClasses: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                {classes.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {classes.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const current = formData.assignedClasses.split(',').map(x => x.trim()).filter(Boolean);
                          if (!current.includes(c.name)) {
                            setFormData({ ...formData, assignedClasses: [...current, c.name].join(', ') });
                          }
                        }}
                        className="px-2 py-0.5 text-[10px] rounded bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
                      >
                        + {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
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
                  <span>{isSubmitting ? 'Registering Teacher...' : 'Register Faculty Member'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
