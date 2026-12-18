'use client';

import React, { useState } from 'react';
import { erpStore } from '@/lib/data/store';
import {
  GraduationCap,
  Lock,
  Phone,
  Mail,
  CheckCircle2,
  ArrowRight,
  Calendar,
  Building2,
  Users,
  Receipt,
  BookOpen,
  Clock,
  FileSpreadsheet,
  Smartphone,
  ShieldCheck,
  TrendingUp,
  Send,
  Menu,
  X,
  Check,
  Laptop,
  Award,
  School
} from 'lucide-react';

interface MainWebsiteProps {
  onOpenLogin: () => void;
  onOpenStudentLogin?: () => void;
}

export const MainWebsite: React.FC<MainWebsiteProps> = ({
  onOpenLogin,
  onOpenStudentLogin
}) => {
  const handleStudentLogin = onOpenStudentLogin || onOpenLogin;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Demo Request Form
  const [instName, setInstName] = useState('');
  const [phone, setPhone] = useState('');
  const [instType, setInstType] = useState('School (CBSE / ICSE / State Board)');
  const [formSubmitted, setFormSubmitted] = useState(false);

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName.trim() || !phone.trim()) return;

    await fetch('/api/public/demo-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        institutionName: instName.trim(),
        phone: phone.trim(),
        institutionType: instType,
      }),
    }).catch(() => {});

    setInstName('');
    setPhone('');
    setFormSubmitted(true);
    setTimeout(() => setFormSubmitted(false), 6000);
  };

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] font-sans scroll-smooth antialiased">
      {/* 1. Top Navigation Bar (Exactly 5 Nav Buttons on Desktop) */}
      <header className="sticky top-0 z-50 w-full bg-[#f8f9ff]/95 backdrop-blur-md border-b border-slate-200/70 shadow-2xs">
        <div className="w-full max-w-7xl mx-auto px-6 md:px-10 py-3.5 flex justify-between items-center">
          {/* Left: Brand Logo */}
          <a href="#" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-[#1e40af] text-white flex items-center justify-center shadow-xs group-hover:scale-95 transition-transform">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xl font-headline font-extrabold text-[#00288e] tracking-tight block leading-none">
                EduCore ERP
              </span>
              <span className="text-[10px] font-semibold text-slate-500 tracking-wide">
                Multi-Tenant Education SaaS
              </span>
            </div>
          </a>

          {/* Right: 5 Crisp Navbar Buttons */}
          <nav className="hidden md:flex items-center gap-6">
            <a
              href="#features"
              className="text-sm text-[#444653] font-medium hover:text-[#1e40af] transition-colors"
            >
              Features
            </a>
            <a
              href="#solutions"
              className="text-sm text-[#444653] font-medium hover:text-[#1e40af] transition-colors"
            >
              Solutions
            </a>
            <a
              href="#pricing"
              className="text-sm text-[#444653] font-medium hover:text-[#1e40af] transition-colors"
            >
              Pricing
            </a>
            <a
              href="#contact"
              className="text-sm text-[#444653] font-medium hover:text-[#1e40af] transition-colors inline-flex items-center gap-1.5"
            >
              <Phone className="w-4 h-4 text-[#00563a]" />
              <span>Contact (8410617268)</span>
            </a>
            <button
              onClick={handleStudentLogin}
              className="inline-flex items-center gap-1.5 bg-[#ecfdf5] text-[#00563a] border border-emerald-300 text-sm font-semibold px-3.5 py-2.5 rounded-lg hover:bg-emerald-100 transition-all cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Student Login</span>
            </button>
            <button
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 bg-[#1e40af] text-white text-sm font-semibold px-4 py-2.5 rounded-lg shadow-xs hover:bg-[#00288e] transition-all cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Login</span>
            </button>
          </nav>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={handleStudentLogin}
              className="inline-flex items-center gap-1 bg-[#ecfdf5] text-[#00563a] border border-emerald-300 text-xs font-semibold px-2.5 py-2 rounded-lg"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Student</span>
            </button>
            <button
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 bg-[#1e40af] text-white text-xs font-semibold px-3 py-2 rounded-lg"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-200/60"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white px-6 py-4 space-y-3 border-t border-slate-200 shadow-md">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-[#1e40af] py-1"
            >
              Features
            </a>
            <a
              href="#solutions"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-[#1e40af] py-1"
            >
              Solutions
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-[#1e40af] py-1"
            >
              Pricing
            </a>
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-[#1e40af] py-1"
            >
              Contact (8410617268)
            </a>
          </div>
        )}
      </header>

      <main>
        {/* 2. Hero Section */}
        <section className="w-full max-w-7xl mx-auto px-6 md:px-10 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#eff4ff] border border-blue-200/80 text-xs font-semibold text-[#1e40af]">
                <span className="w-2 h-2 rounded-full bg-[#00563a]" />
                <span>Multi-Tenant Education ERP for India</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-headline font-extrabold text-[#0b1c30] tracking-tight leading-[1.15]">
                The Complete Operating System for Modern Schools, Colleges &amp; Coaching Institutes
              </h1>

              <p className="text-base sm:text-lg text-[#444653] leading-relaxed max-w-xl">
                Built with strict multi-tenant data isolation, zero floating-point fee ledgers,
                automated CBSE/Board report cards, smart timetable conflict locks, and dedicated
                parent &amp; student self-service portals.
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
                <button
                  onClick={onOpenLogin}
                  className="inline-flex items-center justify-center gap-2 bg-[#1e40af] text-white font-semibold px-5 py-3.5 rounded-lg shadow-sm hover:bg-[#00288e] transition-all cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Institute Login</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={handleStudentLogin}
                  className="inline-flex items-center justify-center gap-2 bg-[#00563a] text-white font-semibold px-5 py-3.5 rounded-lg shadow-sm hover:bg-[#00442d] transition-all cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Student Login</span>
                </button>
                <a
                  href="#contact"
                  className="inline-flex items-center justify-center gap-2 bg-white text-[#0b1c30] font-semibold px-5 py-3.5 rounded-lg border border-slate-300 hover:border-[#1e40af] hover:text-[#1e40af] transition-all"
                >
                  <Calendar className="w-4 h-4 text-[#00563a]" />
                  <span>Book Free Demo (8410617268)</span>
                </a>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#444653]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00563a]" />
                  <span>Strict College Data Isolation</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00563a]" />
                  <span>GST &amp; A4 Fee Receipts</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00563a]" />
                  <span>100% Customizable Setup</span>
                </span>
              </div>
            </div>

            {/* Right Column: Clean UI Preview Card (Matching Stitch Reference) */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-xl border border-slate-200/90 shadow-lg p-6 sm:p-7 space-y-6">
                {/* Preview Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#dde1ff] text-[#001453] flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-headline font-bold text-[#0b1c30]">
                        EduCore Campus Console
                      </p>
                      <p className="text-xs text-[#444653]">
                        Academic Session 2026–27 • Real-Time ERP
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#85f8c4]/40 text-[#005137] text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Tenant Isolated</span>
                  </span>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#eff4ff] rounded-lg p-4 border border-blue-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#444653]">Active Students</span>
                      <Users className="w-4 h-4 text-[#1e40af]" />
                    </div>
                    <p className="text-2xl font-headline font-extrabold text-[#0b1c30]">1,248</p>
                    <p className="text-xs text-[#00563a] font-medium mt-1 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Multi-branch ready</span>
                    </p>
                  </div>

                  <div className="bg-[#eff4ff] rounded-lg p-4 border border-blue-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-[#444653]">Attendance Turnout</span>
                      <CheckCircle2 className="w-4 h-4 text-[#00563a]" />
                    </div>
                    <p className="text-2xl font-headline font-extrabold text-[#0b1c30]">94.6%</p>
                    <p className="text-xs text-[#005137] font-medium mt-1">
                      Daily Class &amp; Batch Register
                    </p>
                  </div>
                </div>

                {/* Fee Receipts Preview Card */}
                <div className="bg-white rounded-lg p-4 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#444653]">Today&apos;s Fee Collection</p>
                      <p className="text-2xl font-headline font-extrabold font-mono text-[#1e40af] mt-0.5">
                        ₹48,500
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-[#dde1ff] text-[#173bab] text-xs font-semibold">
                      Zero-Float Paise Engine
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex items-center justify-between bg-[#eff4ff] px-3 py-2 rounded-md">
                      <span className="font-medium text-[#444653]">UPI / Online</span>
                      <span className="font-bold font-mono text-[#0b1c30]">₹34,200</span>
                    </div>
                    <div className="flex items-center justify-between bg-[#eff4ff] px-3 py-2 rounded-md">
                      <span className="font-medium text-[#444653]">Cash</span>
                      <span className="font-bold font-mono text-[#0b1c30]">₹14,300</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Trusted Institutions Strip */}
        <section id="solutions" className="w-full bg-[#eff4ff] border-y border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 md:px-10 py-10">
            <p className="text-center text-xs font-headline font-bold uppercase tracking-wider text-[#444653] mb-6">
              Tailored Workflows for Every Indian Educational Institution
            </p>
            <div className="flex flex-wrap justify-center items-center gap-4 md:gap-6">
              {[
                { label: 'Private & Public Schools', icon: School },
                { label: 'Degree Colleges (BCA / BBA)', icon: Building2 },
                { label: 'CBSE / UP Board Schools', icon: Award },
                { label: 'Coaching Institutes', icon: BookOpen },
                { label: 'Computer Training Centers', icon: Laptop }
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-200 text-sm font-semibold text-[#0b1c30] shadow-2xs"
                  >
                    <Icon className="w-4 h-4 text-[#1e40af]" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. ERP Capabilities Showcase Grid (3x2) */}
        <section id="features" className="w-full max-w-7xl mx-auto px-6 md:px-10 py-20 lg:py-24">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <span className="text-xs font-headline font-bold uppercase tracking-wider text-[#1e40af]">
              Core Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-headline font-extrabold text-[#0b1c30] tracking-tight">
              Everything Your Institution Needs in One Unified System
            </h2>
            <p className="text-base text-[#444653]">
              Purpose-built modules engineered for Indian academic workflows, zero-error accounting,
              and complete self-service customization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Users,
                badgeBg: 'bg-[#dde1ff] text-[#001453]',
                title: 'Student Admissions & Profiles',
                desc: 'Digital admission forms, SR/Roll number generation, sibling fee discounts, CSV export, and complete student lifecycle tracking.'
              },
              {
                icon: Receipt,
                badgeBg: 'bg-[#85f8c4]/40 text-[#005137]',
                title: 'Bank-Grade Fee Ledgers & A4 Receipts',
                desc: 'Zero floating-point paise precision, custom fee heads, sibling/merit scholarships, UPI/Cash/Bank tracking, and printable A4 receipts.'
              },
              {
                icon: BookOpen,
                badgeBg: 'bg-[#dde1ff] text-[#001453]',
                title: 'Configurable Classes, Sections & Faculty',
                desc: 'Create custom classes, sections with room & seat capacity, class teachers, subject teachers, and custom faculty designations.'
              },
              {
                icon: Clock,
                badgeBg: 'bg-[#85f8c4]/40 text-[#005137]',
                title: 'Timetable Matrix with Conflict Detection',
                desc: 'Configure 5, 6, 8, or 9 daily periods plus recess/lunch breaks with automatic teacher and room double-booking prevention.'
              },
              {
                icon: FileSpreadsheet,
                badgeBg: 'bg-[#dde1ff] text-[#001453]',
                title: 'Attendance, Marks & Report Card Designer',
                desc: 'Daily class-wise attendance register, bulk marks entry, automated CBSE/Board grade computation, and printable report cards.'
              },
              {
                icon: Smartphone,
                badgeBg: 'bg-[#85f8c4]/40 text-[#005137]',
                title: 'Parent, Student & Teacher Portals',
                desc: 'Dedicated mobile-ready login workspaces for parents to track multi-child fees & receipts, students for timetables, and teachers for marks.'
              }
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200/90 p-7 hover:border-[#1e40af]/60 hover:shadow-md transition-all"
                >
                  <div className={`w-11 h-11 rounded-lg ${card.badgeBg} flex items-center justify-center mb-5`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-headline font-bold text-[#0b1c30] mb-2">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#444653] leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Subscription Pricing Section (4 Tiers in INR) */}
        <section id="pricing" className="w-full bg-[#eff4ff] border-y border-slate-200/80 py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-6 md:px-10">
            <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
              <span className="text-xs font-headline font-bold uppercase tracking-wider text-[#1e40af]">
                Transparent SaaS Pricing
              </span>
              <h2 className="text-3xl sm:text-4xl font-headline font-extrabold text-[#0b1c30] tracking-tight">
                Simple, Predictable Plans for Every Institution Size
              </h2>
              <p className="text-base text-[#444653]">
                Monthly and annual subscriptions with dedicated login credentials for your entire campus.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {/* Starter */}
              <div className="bg-white rounded-xl border border-slate-200 p-7 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-headline font-bold text-[#0b1c30]">Starter</h3>
                  <p className="text-xs text-[#444653] mt-1">For coaching &amp; training centers</p>
                  <div className="mt-5 mb-6">
                    <span className="text-3xl font-headline font-extrabold text-[#0b1c30]">₹499</span>
                    <span className="text-sm text-[#444653]">/mo</span>
                  </div>
                  <ul className="space-y-3 text-sm text-[#444653] mb-8">
                    {['Up to 250 Active Students', 'Admissions & Fee Receipts', 'Daily Attendance Tracker', 'Email & Phone Support'].map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#00563a] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="#contact"
                  className="w-full inline-flex justify-center items-center py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-semibold text-[#0b1c30] hover:border-[#1e40af] hover:text-[#1e40af] transition-colors"
                >
                  Get Started
                </a>
              </div>

              {/* Standard */}
              <div className="bg-white rounded-xl border border-slate-200 p-7 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-headline font-bold text-[#0b1c30]">Standard</h3>
                  <p className="text-xs text-[#444653] mt-1">For growing schools &amp; academies</p>
                  <div className="mt-5 mb-6">
                    <span className="text-3xl font-headline font-extrabold text-[#0b1c30]">₹999</span>
                    <span className="text-sm text-[#444653]">/mo</span>
                  </div>
                  <ul className="space-y-3 text-sm text-[#444653] mb-8">
                    {['Up to 750 Active Students', 'Bank-Grade Fee Ledgers & Discounts', 'Timetable Conflict Matrix', 'Parent & Student Portals'].map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#00563a] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="#contact"
                  className="w-full inline-flex justify-center items-center py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-semibold text-[#0b1c30] hover:border-[#1e40af] hover:text-[#1e40af] transition-colors"
                >
                  Choose Standard
                </a>
              </div>

              {/* Professional */}
              <div className="bg-white rounded-xl border-2 border-[#1e40af] p-7 flex flex-col justify-between shadow-md relative">
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#00563a] text-white text-xs font-bold shadow-xs">
                    Most Popular
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-headline font-bold text-[#1e40af]">Professional</h3>
                  <p className="text-xs text-[#444653] mt-1">For established schools &amp; colleges</p>
                  <div className="mt-5 mb-6">
                    <span className="text-3xl font-headline font-extrabold text-[#0b1c30]">₹1,999</span>
                    <span className="text-sm text-[#444653]">/mo</span>
                  </div>
                  <ul className="space-y-3 text-sm text-[#444653] mb-8">
                    {['Up to 2,500 Active Students', 'CBSE / UP Board Report Cards', 'Bulk Marks & Exam Designer', 'Priority WhatsApp & Phone Support'].map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#00563a] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="#contact"
                  className="w-full inline-flex justify-center items-center py-2.5 px-4 rounded-lg bg-[#1e40af] text-white text-sm font-semibold hover:bg-[#00288e] transition-colors shadow-xs"
                >
                  Start Professional
                </a>
              </div>

              {/* Enterprise */}
              <div className="bg-white rounded-xl border border-slate-200 p-7 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-headline font-bold text-[#0b1c30]">Enterprise</h3>
                  <p className="text-xs text-[#444653] mt-1">For multi-branch trusts &amp; groups</p>
                  <div className="mt-5 mb-6">
                    <span className="text-3xl font-headline font-extrabold text-[#0b1c30]">Custom</span>
                  </div>
                  <ul className="space-y-3 text-sm text-[#444653] mb-8">
                    {['Unlimited Students & Branches', 'Dedicated Cloud Tenant', 'Custom Domain & White-Label', 'On-Site Onboarding & SLA'].map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#00563a] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="#contact"
                  className="w-full inline-flex justify-center items-center py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-semibold text-[#0b1c30] hover:border-[#1e40af] hover:text-[#1e40af] transition-colors"
                >
                  Contact Sales
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Contact & Demo Request Section */}
        <section id="contact" className="w-full max-w-7xl mx-auto px-6 md:px-10 py-20 lg:py-24">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Direct Helpline & Onboarding Support */}
              <div className="lg:col-span-5 bg-[#1e40af] text-white p-8 sm:p-10 flex flex-col justify-between space-y-8">
                <div className="space-y-4">
                  <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                    Institutional Onboarding
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-headline font-extrabold leading-tight">
                    Book a Live Demo or Request Your Login Credentials
                  </h2>
                  <p className="text-sm text-blue-100 leading-relaxed">
                    Our onboarding team sets up your college or school workspace, provisions your
                    dedicated admin Login ID &amp; Password, and trains your staff within 24 hours.
                  </p>
                </div>

                <div className="space-y-5 pt-4 border-t border-white/20">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-blue-200 font-medium">Direct Helpline &amp; WhatsApp</p>
                      <a href="tel:+918410617268" className="text-lg font-headline font-bold hover:underline">
                        +91 8410617268
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-blue-200 font-medium">Official Email</p>
                      <a
                        href="mailto:ravikartikcomputers@gmail.com"
                        className="text-sm sm:text-base font-semibold hover:underline break-all"
                      >
                        ravikartikcomputers@gmail.com
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Demo Inquiry Form */}
              <div className="lg:col-span-7 p-8 sm:p-10">
                <h3 className="text-xl font-headline font-bold text-[#0b1c30] mb-2">
                  Request a Free Personalized Demo
                </h3>
                <p className="text-sm text-[#444653] mb-6">
                  Fill in your institution details and our team will reach out on WhatsApp or Phone.
                </p>

                <form onSubmit={handleDemoSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-[#0b1c30] mb-1.5">
                      Institution Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={instName}
                      onChange={(e) => setInstName(e.target.value)}
                      placeholder="e.g., Kartike Institute of Management & Technology"
                      className="w-full rounded-lg border border-slate-300 bg-[#f8f9ff] text-[#0b1c30] text-sm px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1e40af]/20 focus:border-[#1e40af]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-medium text-[#0b1c30] mb-1.5">
                        Phone / WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full rounded-lg border border-slate-300 bg-[#f8f9ff] text-[#0b1c30] text-sm px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1e40af]/20 focus:border-[#1e40af]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#0b1c30] mb-1.5">
                        Institution Type
                      </label>
                      <select
                        value={instType}
                        onChange={(e) => setInstType(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-[#f8f9ff] text-[#0b1c30] text-sm px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1e40af]/20 focus:border-[#1e40af]"
                      >
                        <option value="School (CBSE / ICSE / State Board)">School (CBSE / ICSE / State Board)</option>
                        <option value="College / Degree Institute">College / Degree Institute</option>
                        <option value="Coaching Institute">Coaching Institute</option>
                        <option value="Computer Training Center">Computer Training Center</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1e40af] text-white font-semibold px-6 py-3 rounded-lg shadow-xs hover:bg-[#00288e] transition-all cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Request Free Demo</span>
                  </button>

                  {formSubmitted && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Thank you! Your demo request has been recorded. Call +91 8410617268 or wait for our callback.
                      </span>
                    </div>
                  )}
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. Footer */}
      <footer className="w-full bg-[#eff4ff] border-t border-slate-200/80">
        <div className="w-full max-w-7xl mx-auto px-6 md:px-10 py-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <span className="text-lg font-headline font-bold text-[#00288e]">EduCore ERP</span>
            <span className="hidden sm:inline text-slate-400">•</span>
            <span className="text-sm text-[#444653]">
              © {new Date().getFullYear()} EduCore ERP. All rights reserved.
            </span>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-sm text-[#444653]">
            <a href="#features" className="hover:text-[#1e40af] transition-colors">Features</a>
            <a href="#solutions" className="hover:text-[#1e40af] transition-colors">Solutions</a>
            <a href="#pricing" className="hover:text-[#1e40af] transition-colors">Pricing</a>
            <a href="tel:8410617268" className="hover:text-[#1e40af] transition-colors font-semibold">
              +91 8410617268
            </a>
            <a href="mailto:ravikartikcomputers@gmail.com" className="hover:text-[#1e40af] transition-colors">
              ravikartikcomputers@gmail.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
