
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Layout } from './components/Layout';
import { AppState, Student, AttendanceRecord, House, LateCategory } from './types';
import { VALID_FORMS, VALID_CLASSES, NAME_SEPARATORS, HOUSE_DORM_MAPPING } from './constants';
import { analyzeLateReason } from './services/geminiService';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/initials/svg?seed=Dorm";

const resizeImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 256;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; }
        } else {
          if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject('Canvas context failed');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const HouseBadge = ({ house }: { house: House }) => {
  const colors = {
    'Bendahara': 'bg-blue-50 text-blue-600 border-blue-100',
    'Laksamana': 'bg-red-50 text-red-600 border-red-100',
    'Temenggong': 'bg-emerald-50 text-emerald-600 border-emerald-100',
    'Syahbandar': 'bg-amber-50 text-amber-600 border-amber-100'
  };
  return <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${colors[house]}`}>{house}</span>;
};

const CategoryBadge = ({ category }: { category?: string }) => {
  const colors: Record<string, string> = {
    'Latihan Sukan/Unit': 'bg-purple-50 text-purple-600 border-purple-100',
    'Masalah Kesihatan': 'bg-rose-50 text-rose-600 border-rose-100',
    'Terbabas Tidur': 'bg-orange-50 text-orange-600 border-orange-100',
    'Urusan Keluarga': 'bg-blue-50 text-blue-600 border-blue-100',
    'Lain-lain': 'bg-slate-50 text-slate-600 border-slate-100'
  };
  return <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-wider border ${colors[category || 'Lain-lain']}`}>{category || 'Lain-lain'}</span>;
};

const App: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(isSupabaseConfigured);

  // Fetch Data from Supabase
  const fetchData = async () => {
    if (!supabase) return;
    setIsInitialLoading(true);
    try {
      const { data: stdData, error: stdErr } = await supabase.from('students').select('*');
      if (stdErr) throw stdErr;
      
      const mappedStudents: Student[] = (stdData || []).map(s => ({
        id: s.id,
        name: s.name,
        code: s.code,
        room: s.room,
        house: s.house,
        form: s.form,
        classLabel: s.class_label,
        imageUrl: s.image_url
      }));
      setStudents(mappedStudents);

      const { data: recData, error: recErr } = await supabase.from('attendance_records').select('*').order('timestamp', { ascending: false });
      if (recErr) throw recErr;

      const mappedRecords: AttendanceRecord[] = (recData || []).map(r => ({
        id: r.id,
        studentId: r.student_id,
        studentName: r.student_name,
        studentImageUrl: r.student_image_url,
        house: r.house,
        room: r.room,
        form: r.form,
        classLabel: r.class_label,
        timestamp: r.timestamp,
        reason: r.reason,
        aiAnalysis: r.ai_analysis,
        aiCategory: r.ai_category as LateCategory
      }));
      setRecords(mappedRecords);
    } catch (err) {
      console.error("Fetch Error:", err);
    } finally {
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    if (isSupabaseConfigured) {
      fetchData();
    }
  }, []);

  const [view, setView] = useState<AppState>(AppState.IDENTIFICATION);
  const [code, setCode] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [lateReason, setLateReason] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState('');
  const [error, setError] = useState('');
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(false);

  // Auth State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [isAdminAuthVisible, setIsAdminAuthVisible] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [authTarget, setAuthTarget] = useState<AppState | null>(null);
  
  // Dashboard Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterHouse, setFilterHouse] = useState<House | 'Semua'>('Semua');
  const [filterBatch, setFilterBatch] = useState<number | 'Semua'>('Semua');
  const [filterClass, setFilterClass] = useState<string | 'Semua'>('Semua');
  const [filterCategory, setFilterCategory] = useState<LateCategory | 'Semua'>('Semua');

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isStudentFormOpen, setIsStudentFormOpen] = useState(false);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const [formFirstName, setFormFirstName] = useState('');
  const [formSeparator, setFormSeparator] = useState('');
  const [formLastName, setFormLastName] = useState('');
  const [studentFormData, setStudentFormData] = useState<Partial<Student>>({
    house: 'Bendahara', form: 1, classLabel: 'Amanah', imageUrl: '', room: '1A1', code: ''
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analytics Engine
  const analytics = useMemo(() => {
    const houseStats: Record<House, { demerits: number; top3Dorms: { room: string; count: number }[] }> = {
      'Temenggong': { demerits: 0, top3Dorms: [] },
      'Syahbandar': { demerits: 0, top3Dorms: [] },
      'Laksamana': { demerits: 0, top3Dorms: [] },
      'Bendahara': { demerits: 0, top3Dorms: [] }
    };
    
    const houseDormFrequency: Record<House, Record<string, number>> = {
      'Temenggong': {}, 'Syahbandar': {}, 'Laksamana': {}, 'Bendahara': {}
    };

    records.forEach(rec => {
      houseStats[rec.house].demerits++;
      if (!houseDormFrequency[rec.house][rec.room]) houseDormFrequency[rec.house][rec.room] = 0;
      houseDormFrequency[rec.house][rec.room]++;
    });

    (Object.keys(houseStats) as House[]).forEach(h => {
      houseStats[h].top3Dorms = Object.entries(houseDormFrequency[h])
        .map(([room, count]) => ({ room, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);
    });

    const filteredLogs = records.filter(rec => {
      const matchesHouse = filterHouse === 'Semua' || rec.house === filterHouse;
      const matchesBatch = filterBatch === 'Semua' || rec.form === filterBatch;
      const matchesClass = filterClass === 'Semua' || rec.classLabel === filterClass;
      const matchesCategory = filterCategory === 'Semua' || rec.aiCategory === filterCategory;
      const matchesSearch = rec.studentName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesHouse && matchesBatch && matchesClass && matchesCategory && matchesSearch;
    });

    return { houseStats, filteredLogs };
  }, [records, filterHouse, filterBatch, filterClass, filterCategory, searchQuery]);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const student = students.find(s => s.code === code);
    setIsLoading(false);
    if (student) {
      setSelectedStudent(student);
      setView(AppState.REASON_ENTRY);
      setError('');
      setLateReason('');
    } else {
      setError('Kod tidak sah.');
      setCode('');
    }
  };

  const handleConfirmLog = async () => {
    if (!selectedStudent || !supabase) return;
    if (!lateReason.trim()) { alert('Sila masukkan alasan anda.'); return; }
    setIsLoading(true);
    const now = new Date().toISOString();
    const result = await analyzeLateReason(selectedStudent.name, lateReason, now);
    
    const { data, error: insErr } = await supabase.from('attendance_records').insert([{
      student_id: selectedStudent.id,
      student_name: selectedStudent.name,
      student_image_url: selectedStudent.imageUrl || DEFAULT_AVATAR,
      house: selectedStudent.house,
      room: selectedStudent.room,
      form: selectedStudent.form,
      class_label: selectedStudent.classLabel,
      reason: lateReason,
      ai_analysis: result.ulasan,
      ai_category: result.category,
      timestamp: now
    }]).select();

    if (insErr) {
      alert("Gagal menyimpan rekod: " + insErr.message);
    } else {
      setAiFeedback(result.ulasan);
      await fetchData(); // Refresh records
      setView(AppState.SUCCESS);
    }
    setIsLoading(false);
  };

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || !supabase) return;
    setIsLoading(true);
    const result = await analyzeLateReason(editingRecord.studentName, editingRecord.reason, editingRecord.timestamp);
    
    const { error: upErr } = await supabase.from('attendance_records').update({
      reason: editingRecord.reason,
      ai_analysis: result.ulasan,
      ai_category: result.category
    }).eq('id', editingRecord.id);

    if (upErr) alert(upErr.message);
    else await fetchData();

    setIsLoading(false);
    setEditingRecord(null);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const fullName = formSeparator 
      ? `${formFirstName.trim()} ${formSeparator} ${formLastName.trim()}`.toUpperCase()
      : `${formFirstName.trim()} ${formLastName.trim()}`.toUpperCase();

    const dbPayload = {
      name: fullName,
      code: studentFormData.code || '',
      room: studentFormData.room || '1A1',
      house: studentFormData.house as House || 'Bendahara',
      form: studentFormData.form || 1,
      class_label: studentFormData.classLabel || 'Amanah',
      image_url: studentFormData.imageUrl || DEFAULT_AVATAR,
    };

    if (editingStudent) {
      const { error: upErr } = await supabase.from('students').update(dbPayload).eq('id', editingStudent.id);
      if (upErr) {
        if (upErr.code === '23505') alert("the id already exists and make a new one");
        else alert(upErr.message);
      } else {
        await fetchData();
        setIsStudentFormOpen(false);
      }
    } else {
      const { error: insErr } = await supabase.from('students').insert([dbPayload]);
      if (insErr) {
        if (insErr.code === '23505') alert("the id already exists and make a new one");
        else alert(insErr.message);
      } else {
        await fetchData();
        setIsStudentFormOpen(false);
      }
    }
  };

  const triggerAuth = (target: AppState) => {
    if (isAdminAuthenticated) {
      setView(target);
      setIsSideMenuOpen(false);
    } else {
      setAuthTarget(target);
      setIsAdminAuthVisible(true);
      setAdminPasscode('');
      setAdminError('');
    }
  };

  const handleAdminAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasscode === 'WEA0247') { 
      setIsAdminAuthenticated(true);
      setIsAdminAuthVisible(false);
      setAdminError('');
      if (authTarget) {
        setView(authTarget);
        setAuthTarget(null);
        setIsSideMenuOpen(false);
      }
    } else {
      setAdminError('Kata laluan salah.');
      setAdminPasscode('');
    }
  };

  const handleLogout = () => {
    setIsAdminAuthenticated(false);
    setView(AppState.IDENTIFICATION);
    setIsSideMenuOpen(false);
  };

  const getHouseColors = (house: House) => {
    switch (house) {
      case 'Bendahara': return { bg: 'bg-blue-600', text: 'text-blue-700' };
      case 'Laksamana': return { bg: 'bg-red-600', text: 'text-red-700' };
      case 'Temenggong': return { bg: 'bg-emerald-600', text: 'text-emerald-700' };
      case 'Syahbandar': return { bg: 'bg-amber-400', text: 'text-amber-700' };
      default: return { bg: 'bg-slate-500', text: 'text-slate-700' };
    }
  };

  // If environment variables are missing, show a setup screen instead of crashing
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 p-8">
        <div className="bg-white rounded-[3rem] p-12 max-w-xl shadow-2xl animate-in">
          <div className="w-20 h-20 bg-amber-100 rounded-[2rem] flex items-center justify-center mb-8">
            <svg className="w-10 h-10 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </div>
          <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter mb-4">Konfigurasi Diperlukan</h2>
          <p className="text-slate-500 font-medium mb-8 leading-relaxed">
            Sila masukkan pembolehubah persekitaran (Environment Variables) berikut dalam dashboard Vercel anda untuk mengaktifkan database Supabase:
          </p>
          <div className="space-y-3 mb-10">
            <code className="block bg-slate-50 p-4 rounded-xl text-xs font-mono font-bold text-slate-700 border">NEXT_PUBLIC_SUPABASE_URL</code>
            <code className="block bg-slate-50 p-4 rounded-xl text-xs font-mono font-bold text-slate-700 border">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
            <code className="block bg-slate-50 p-4 rounded-xl text-xs font-mono font-bold text-slate-700 border">API_KEY (Google Gemini)</code>
          </div>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center italic">Hubungi Admin jika masalah berterusan.</p>
        </div>
      </div>
    );
  }

  if (isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="font-black text-slate-400 uppercase tracking-widest text-xs">Memuatkan ALETS...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans relative text-slate-900">
      {/* Sidebar Navigation */}
      <div className={`fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[100] transition-opacity ${isSideMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSideMenuOpen(false)} />
      <div className={`fixed top-0 left-0 h-full w-80 bg-white border-r z-[110] transition-transform duration-500 ${isSideMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-10 flex flex-col h-full">
          <div className="flex items-center gap-4 mb-14">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-black shadow-lg">AL</div>
            <div>
              <h2 className="text-xl font-black">ALETS</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Dormitory Hub</p>
            </div>
          </div>
          <nav className="flex-1 space-y-3">
            <button onClick={() => { setView(AppState.IDENTIFICATION); setIsSideMenuOpen(false); }} className={`w-full text-left px-6 py-4 rounded-2xl font-black text-sm ${view === AppState.IDENTIFICATION ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:bg-slate-50'}`}>Sesi Pelajar</button>
            <button onClick={() => triggerAuth(AppState.ADMIN_DASHBOARD)} className={`w-full text-left px-6 py-4 rounded-2xl font-black text-sm ${view === AppState.ADMIN_DASHBOARD ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:bg-slate-50'}`}>Analisis Asrama</button>
            <button onClick={() => triggerAuth(AppState.STUDENT_MANAGEMENT)} className={`w-full text-left px-6 py-4 rounded-2xl font-black text-sm ${view === AppState.STUDENT_MANAGEMENT ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:bg-slate-50'}`}>Pengurusan Pelajar</button>
          </nav>
          {isAdminAuthenticated && (
            <div className="mt-auto pt-10 border-t">
              <button onClick={handleLogout} className="w-full text-red-500 font-black text-[10px] uppercase py-4 bg-red-50 rounded-2xl">Log Keluar Admin</button>
            </div>
          )}
        </div>
      </div>

      <button onClick={() => setIsSideMenuOpen(true)} className="fixed top-8 left-8 p-4 bg-white border rounded-2xl shadow-xl z-[90] hover:scale-110 transition-all">
        <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="3" d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>

      {/* Admin Auth Modal */}
      {isAdminAuthVisible && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-12 w-full max-sm shadow-2xl animate-in">
            <h3 className="text-xl font-black mb-4 text-center uppercase tracking-tighter">Admin Login</h3>
            <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
              <input type="password" autoFocus className="w-full p-5 rounded-2xl border-2 bg-slate-50 text-center font-mono text-2xl outline-none" value={adminPasscode} onChange={(e) => setAdminPasscode(e.target.value)} placeholder="••••" />
              {adminError && <p className="text-red-500 text-xs text-center font-bold">{adminError}</p>}
              <button type="submit" className="w-full bg-slate-900 text-white font-black py-5 rounded-2xl">Sahkan</button>
              <button type="button" onClick={() => setIsAdminAuthVisible(false)} className="w-full text-slate-400 text-[10px] font-black uppercase text-center mt-4">Batal</button>
            </form>
          </div>
        </div>
      )}

      {/* View Switcher */}
      {view === AppState.IDENTIFICATION && (
        <Layout title="Sahkan Identiti">
          <div className="bg-white rounded-[3rem] p-12 shadow-sm border border-slate-100 mt-10">
            <h2 className="text-xl font-black mb-10 text-center uppercase tracking-widest">Masukkan Kod 4 Digit</h2>
            <form onSubmit={handleCodeSubmit} className="space-y-8">
              <input type="password" maxLength={4} className="w-full text-center text-5xl tracking-[0.8em] font-mono py-8 bg-slate-50 border-2 rounded-[2rem] focus:border-indigo-500 outline-none" value={code} onChange={(e) => setCode(e.target.value)} placeholder="0000" />
              {error && <p className="text-red-500 text-xs text-center font-bold">{error}</p>}
              <button type="submit" disabled={isLoading} className="w-full bg-indigo-600 text-white font-black py-6 rounded-[1.5rem] shadow-xl uppercase transition-transform active:scale-95">MULA CHECK-IN</button>
            </form>
          </div>
        </Layout>
      )}

      {view === AppState.REASON_ENTRY && selectedStudent && (
        <Layout title="Alasan Kelewatan">
          <div className="bg-white rounded-[3rem] p-10 shadow-sm border border-slate-100 mt-10 text-center animate-in">
            <div className="flex flex-col items-center mb-8">
              <img src={selectedStudent.imageUrl || DEFAULT_AVATAR} className="w-32 h-32 rounded-[2rem] object-cover shadow-lg border-4 border-white mb-4" />
              <h2 className="text-xl font-black uppercase tracking-tight">{selectedStudent.name}</h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">DORM {selectedStudent.room} • {selectedStudent.house}</p>
            </div>
            <div className="text-left space-y-4 mb-10">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Alasan Anda:</label>
              <textarea className="w-full bg-slate-50 border-2 rounded-[1.5rem] p-6 text-sm font-bold focus:border-indigo-500 outline-none min-h-[120px]" placeholder="Kenapa anda lewat?" value={lateReason} onChange={(e) => setLateReason(e.target.value)} />
            </div>
            <button onClick={handleConfirmLog} disabled={isLoading} className="w-full bg-slate-900 text-white font-black py-6 rounded-[1.5rem] shadow-xl uppercase transition-all">{isLoading ? 'MENYIMPAN...' : 'HANTAR REKOD'}</button>
            <button onClick={() => setView(AppState.IDENTIFICATION)} disabled={isLoading} className="w-full text-slate-400 font-black text-[10px] uppercase mt-8">Batal</button>
          </div>
        </Layout>
      )}

      {view === AppState.SUCCESS && (
        <Layout title="Berjaya">
          <div className="bg-white rounded-[3rem] p-12 shadow-sm border border-slate-100 mt-10 text-center animate-in">
            <div className="w-20 h-20 bg-emerald-100 rounded-[2rem] flex items-center justify-center mx-auto mb-8">
              <svg className="w-10 h-10 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>
            </div>
            <h2 className="text-2xl font-black mb-4 uppercase tracking-tighter">Rekod Disimpan</h2>
            <div className="bg-slate-50 p-6 rounded-3xl mb-10 border border-slate-100">
              <p className="text-slate-600 text-sm leading-relaxed italic font-medium">"{aiFeedback}"</p>
            </div>
            <button onClick={() => setView(AppState.IDENTIFICATION)} className="w-full bg-indigo-600 text-white font-black py-6 rounded-[2rem] shadow-xl uppercase">Selesai</button>
          </div>
        </Layout>
      )}

      {/* Admin Dashboard */}
      {view === AppState.ADMIN_DASHBOARD && (
        <div className="p-8 lg:p-12 xl:p-16 max-w-[1600px] mx-auto lg:ml-80 animate-in">
          <header className="mb-14 flex justify-between items-start">
            <div>
              <h2 className="text-5xl font-black text-slate-900 tracking-tighter uppercase leading-none">Analisis Asrama</h2>
              <p className="text-slate-400 font-bold uppercase text-[11px] tracking-[0.3em] mt-4">Statistik Disiplin & Hotspot Bilik</p>
            </div>
            <button onClick={async () => { if(confirm('Kosongkan semua rekod log?') && supabase) { await supabase.from('attendance_records').delete().neq('id', '0'); await fetchData(); } }} className="bg-red-50 text-red-500 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100 transition-colors">Padam Semua Log</button>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {(['Temenggong', 'Syahbandar', 'Laksamana', 'Bendahara'] as House[]).map(h => (
              <div key={h} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 flex flex-col shadow-sm transition-all hover:shadow-md">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{h}</p>
                    <p className="text-5xl font-black mt-1 text-slate-800 tracking-tighter">{analytics.houseStats[h].demerits}</p>
                  </div>
                  <div className={`p-4 rounded-2xl ${getHouseColors(h).bg} text-white shadow-lg`}>
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12,2L4.5,20.29L5.21,21L12,18L18.79,21L19.5,20.29L12,2Z" /></svg>
                  </div>
                </div>
                <div className="mt-auto space-y-3 border-t pt-6">
                  <p className="text-[8px] font-black text-slate-300 uppercase tracking-[0.2em] mb-1">Paling Kerap Lewat</p>
                  {analytics.houseStats[h].top3Dorms.map((d, i) => (
                    <div key={d.room} className="flex justify-between items-center text-[11px] font-bold">
                      <span className="text-slate-500">Bilik {d.room}</span>
                      <span className="font-black text-slate-900 bg-slate-50 px-2 py-0.5 rounded-md">{d.count}</span>
                    </div>
                  ))}
                  {analytics.houseStats[h].top3Dorms.length === 0 && <p className="text-[10px] text-slate-300 italic">Tiada data</p>}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-[3.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
            <header className="p-10 border-b bg-slate-50/30">
              <div className="flex flex-wrap items-center justify-between gap-6 mb-10">
                <div>
                  <h4 className="text-sm font-black uppercase tracking-[0.2em] text-slate-900 mb-1">Log Terperinci</h4>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Pantauan kehadiran mengikut kriteria</p>
                </div>
                <div className="flex-1 max-w-lg">
                  <div className="relative">
                    <input 
                      type="text" 
                      className="w-full bg-white border-2 rounded-2xl px-12 py-5 text-sm font-bold outline-none shadow-sm focus:border-indigo-500 transition-all" 
                      placeholder="Cari nama pelajar..." 
                      value={searchQuery} 
                      onChange={(e) => setSearchQuery(e.target.value)} 
                    />
                    <svg className="w-5 h-5 text-slate-300 absolute left-5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="3" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4 items-end">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-2 tracking-widest">Rumah</label>
                  <select className="w-full bg-white border-2 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-indigo-400" value={filterHouse} onChange={(e) => setFilterHouse(e.target.value as House | 'Semua')}>
                    <option value="Semua">Semua Rumah</option>
                    <option value="Temenggong">Temenggong</option><option value="Syahbandar">Syahbandar</option><option value="Laksamana">Laksamana</option><option value="Bendahara">Bendahara</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-2 tracking-widest">Tingkatan</label>
                  <select className="w-full bg-white border-2 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-indigo-400" value={filterBatch} onChange={(e) => setFilterBatch(e.target.value === 'Semua' ? 'Semua' : parseInt(e.target.value))}>
                    <option value="Semua">Semua Form</option>
                    {VALID_FORMS.map(f => <option key={f} value={f}>Form {f}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-2 tracking-widest">Kelas</label>
                  <select className="w-full bg-white border-2 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-indigo-400" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
                    <option value="Semua">Semua Kelas</option>
                    {VALID_CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-2 tracking-widest">Kategori</label>
                  <select className="w-full bg-white border-2 rounded-xl px-4 py-3 text-xs font-bold outline-none focus:border-indigo-400" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value as LateCategory | 'Semua')}>
                    <option value="Semua">Semua Kategori</option>
                    <option value="Latihan Sukan/Unit">Latihan</option><option value="Masalah Kesihatan">Kesihatan</option><option value="Terbabas Tidur">Terbabas</option><option value="Urusan Keluarga">Keluarga</option><option value="Lain-lain">Lain-lain</option>
                  </select>
                </div>
                <div>
                  <button onClick={() => { setFilterHouse('Semua'); setFilterBatch('Semua'); setFilterCategory('Semua'); setFilterClass('Semua'); setSearchQuery(''); }} className="w-full bg-slate-100 text-slate-500 text-[10px] font-black uppercase py-3.5 rounded-xl hover:bg-slate-200 transition-colors tracking-widest">Reset Filter</button>
                </div>
              </div>
            </header>

            <div className="overflow-auto custom-scrollbar max-h-[600px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white border-b z-10">
                  <tr>
                    <th className="px-10 py-6 text-[10px] font-black uppercase text-slate-400 tracking-wider">Profil Pelajar</th>
                    <th className="px-10 py-6 text-[10px] font-black uppercase text-slate-400 tracking-wider">Analisis / Alasan</th>
                    <th className="px-10 py-6 text-[10px] font-black uppercase text-slate-400 tracking-wider">Bilik & Rumah</th>
                    <th className="px-10 py-6 text-[10px] font-black uppercase text-slate-400 tracking-wider text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {analytics.filteredLogs.map(rec => (
                    <tr key={rec.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-10 py-7 flex items-center gap-5">
                        <img src={rec.studentImageUrl || DEFAULT_AVATAR} className="w-12 h-12 rounded-2xl object-cover shadow-sm" />
                        <div>
                          <p className="font-black text-slate-800 text-sm uppercase leading-tight tracking-tight">{rec.studentName}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">F{rec.form} • {rec.classLabel}</p>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <div className="flex flex-col gap-2">
                          <CategoryBadge category={rec.aiCategory} />
                          <p className="text-[11px] text-slate-500 font-medium italic leading-relaxed max-w-sm">"{rec.reason}"</p>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <p className="text-sm font-black uppercase text-slate-700 leading-none mb-1">Bilik {rec.room}</p>
                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-tighter">{rec.house}</p>
                      </td>
                      <td className="px-10 py-7 text-right">
                        <button onClick={() => setEditingRecord(rec)} className="bg-indigo-50 text-indigo-600 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase hover:bg-indigo-100 transition-all shadow-sm">Sunting</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Student Management View */}
      {view === AppState.STUDENT_MANAGEMENT && (
        <div className="p-8 lg:p-12 xl:p-16 max-w-[1600px] mx-auto lg:ml-80 animate-in">
          <header className="flex justify-between items-end mb-16">
            <div>
              <h2 className="text-5xl font-black text-slate-900 tracking-tighter uppercase leading-none">Profil Pelajar</h2>
              <p className="text-slate-400 font-bold uppercase text-[11px] tracking-[0.3em] mt-4">Database Penghuni Asrama</p>
            </div>
            <div className="flex gap-4">
              <button onClick={async () => { if(confirm('Adakah anda pasti mahu memadam SEMUA profil pelajar?') && supabase) { await supabase.from('students').delete().neq('id', '0'); await fetchData(); } }} className="bg-red-50 text-red-500 px-8 py-5 rounded-3xl font-black uppercase text-[10px] tracking-widest shadow-sm hover:bg-red-100 transition-all">Padam Semua Profil</button>
              <button onClick={() => { setEditingStudent(null); setFormFirstName(''); setFormSeparator(''); setFormLastName(''); setStudentFormData({house: 'Bendahara', form: 1, classLabel: 'Amanah', room: '1A1', code: ''}); setIsStudentFormOpen(true); }} className="bg-slate-900 text-white px-10 py-5 rounded-3xl font-black uppercase text-[10px] tracking-widest shadow-xl hover:scale-105 transition-all">Daftar Pelajar Baru</button>
            </div>
          </header>

          <div className="bg-white rounded-[4rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[750px]">
            <div className="p-10 border-b bg-slate-50/20">
              <div className="relative">
                <input type="text" className="w-full bg-white border-2 rounded-2xl px-12 py-5 text-sm font-bold outline-none focus:border-indigo-400 transition-all" placeholder="Cari Nama atau Kod Pelajar..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                <svg className="w-5 h-5 text-slate-300 absolute left-5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="3" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
            </div>
            <div className="flex-1 overflow-auto custom-scrollbar p-10 space-y-4">
              {students
                .filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.code.includes(searchQuery))
                .map(s => (
                  <div key={s.id} onClick={() => setExpandedStudentId(expandedStudentId === s.id ? null : s.id)} className={`bg-white rounded-[2.5rem] border transition-all cursor-pointer ${expandedStudentId === s.id ? 'ring-2 ring-indigo-500 shadow-xl' : 'border-slate-100 hover:border-indigo-200'}`}>
                    <div className="p-8 flex items-center justify-between">
                      <div className="flex items-center gap-6">
                        <img src={s.imageUrl || DEFAULT_AVATAR} className="w-16 h-16 rounded-2xl object-cover" />
                        <div>
                          <p className="font-black text-slate-800 text-lg uppercase leading-tight tracking-tight">{s.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">DORM {s.room} • {s.house}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <HouseBadge house={s.house} />
                        <svg className={`w-5 h-5 text-slate-400 transition-transform ${expandedStudentId === s.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Student Form Modal - SUPABASE SAVE HANDLER */}
      {isStudentFormOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-6 z-[200] animate-in">
          <div className="bg-white rounded-[4rem] p-16 w-full max-w-5xl shadow-2xl overflow-y-auto max-h-[90vh]">
            <h3 className="text-5xl font-black text-slate-900 tracking-tighter uppercase mb-10 leading-none">{editingStudent ? 'Kemaskini Pelajar' : 'Pendaftaran Pelajar'}</h3>
            <form onSubmit={handleSaveStudent} className="space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
                <div className="space-y-8">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Nama Penuh</label>
                    <input type="text" placeholder="NAMA DEPAN" required className="w-full bg-slate-50 border-2 rounded-2xl px-8 py-6 text-sm font-bold focus:border-indigo-500 outline-none uppercase" value={formFirstName} onChange={(e) => setFormFirstName(e.target.value)} />
                    <div className="grid grid-cols-3 gap-4">
                      <select className="col-span-1 bg-slate-50 border-2 rounded-2xl px-4 py-6 text-sm font-bold outline-none cursor-pointer" value={formSeparator} onChange={(e) => setFormSeparator(e.target.value)}>
                        {NAME_SEPARATORS.map(s => <option key={s} value={s}>{s === '' ? '(TIADA)' : s}</option>)}
                      </select>
                      <input type="text" placeholder="NAMA BELAKANG" required className="col-span-2 bg-slate-50 border-2 rounded-2xl px-8 py-6 text-sm font-bold focus:border-indigo-500 outline-none uppercase" value={formLastName} onChange={(e) => setFormLastName(e.target.value)} />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-8">
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 block mb-4 tracking-widest">Tingkatan</label>
                      <select className="w-full bg-slate-50 border-2 rounded-2xl px-8 py-6 text-sm font-bold outline-none cursor-pointer focus:border-indigo-500" value={studentFormData.form} onChange={(e) => setStudentFormData({...studentFormData, form: parseInt(e.target.value)})}>
                        {VALID_FORMS.map(f => <option key={f} value={f}>Form {f}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 block mb-4 tracking-widest">Kelas</label>
                      <select className="w-full bg-slate-50 border-2 rounded-2xl px-8 py-6 text-sm font-bold outline-none cursor-pointer focus:border-indigo-500" value={studentFormData.classLabel} onChange={(e) => setStudentFormData({...studentFormData, classLabel: e.target.value})}>
                        {VALID_CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-8">
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 block mb-4 tracking-widest">Kod Unik (4 Digit)</label>
                      <input type="text" maxLength={4} required className="w-full bg-slate-50 border-2 rounded-2xl px-10 py-6 text-xl font-mono font-black text-center tracking-[0.4em] outline-none focus:border-indigo-500" value={studentFormData.code} onChange={(e) => setStudentFormData({...studentFormData, code: e.target.value})} />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 block mb-4 tracking-widest">Rumah Sukan</label>
                      <select className="w-full bg-slate-50 border-2 rounded-2xl px-8 py-6 text-sm font-bold outline-none cursor-pointer focus:border-indigo-500" value={studentFormData.house} onChange={(e) => {
                        const newHouse = e.target.value as House;
                        setStudentFormData({...studentFormData, house: newHouse, room: HOUSE_DORM_MAPPING[newHouse][0]});
                      }}>
                        {['Temenggong', 'Syahbandar', 'Laksamana', 'Bendahara'].map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="space-y-10">
                  <div onClick={() => !isUploading && fileInputRef.current?.click()} className="relative w-full aspect-square rounded-[3.5rem] bg-slate-50 border-4 border-dashed border-slate-200 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-indigo-300 transition-all">
                    {isUploading ? <div className="animate-spin w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full" /> : studentFormData.imageUrl ? <img src={studentFormData.imageUrl} className="w-full h-full object-cover" /> : <p className="text-slate-400 font-bold uppercase tracking-widest">Muat Naik Gambar</p>}
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) { setIsUploading(true); resizeImage(file).then(r => { setStudentFormData({...studentFormData, imageUrl: r}); setIsUploading(false); }); }
                    }} />
                  </div>
                </div>
              </div>
              <div className="flex gap-6 pt-6">
                <button type="submit" className="flex-1 bg-slate-900 text-white font-black py-8 rounded-[2.5rem] shadow-2xl hover:scale-[1.01] transition-all uppercase tracking-widest">Simpan Profil</button>
                <button type="button" onClick={() => setIsStudentFormOpen(false)} className="px-16 bg-slate-100 text-slate-500 font-black py-8 rounded-[2.5rem] uppercase text-[10px] tracking-widest">Batal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingRecord && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-6 z-[250] animate-in">
          <div className="bg-white rounded-[3.5rem] p-12 w-full max-w-2xl shadow-2xl">
            <h3 className="text-3xl font-black mb-8 uppercase tracking-tighter">Sunting Log Kelewatan</h3>
            <form onSubmit={handleUpdateRecord} className="space-y-8">
              <div className="bg-slate-50 p-8 rounded-[2rem] flex items-center gap-6 border">
                <img src={editingRecord.studentImageUrl || DEFAULT_AVATAR} className="w-20 h-20 rounded-2xl object-cover shadow-sm" />
                <div>
                  <p className="font-black text-xl uppercase tracking-tight leading-none mb-2">{editingRecord.studentName}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">F{editingRecord.form} • Bilik {editingRecord.room} • {editingRecord.house}</p>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3 ml-2">Alasan Pelajar</label>
                <textarea className="w-full bg-slate-50 border-2 rounded-[1.5rem] p-6 text-sm font-bold outline-none focus:border-indigo-500 min-h-[140px]" value={editingRecord.reason} onChange={(e) => setEditingRecord({...editingRecord, reason: e.target.value})} />
              </div>
              <div className="flex flex-col gap-4 pt-4">
                <div className="flex gap-6">
                  <button type="submit" disabled={isLoading} className="flex-1 bg-slate-900 text-white font-black py-6 rounded-3xl uppercase tracking-widest transition-transform active:scale-95 shadow-xl">{isLoading ? 'MENYIMPAN...' : 'SIMPAN PERUBAHAN'}</button>
                  <button type="button" onClick={() => setEditingRecord(null)} className="px-10 bg-slate-100 text-slate-500 font-black py-6 rounded-3xl uppercase text-[10px] tracking-widest">Batal</button>
                </div>
                <button type="button" onClick={async () => { if(confirm('Padam rekod ini?') && supabase) { await supabase.from('attendance_records').delete().eq('id', editingRecord.id); await fetchData(); setEditingRecord(null); } }} className="w-full py-5 text-red-500 font-black uppercase text-[10px] tracking-[0.2em] hover:bg-red-50 rounded-2xl transition-colors mt-2">Padam Rekod Ini Secara Kekal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 6px; width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 20px; border: 2px solid transparent; background-clip: content-box; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #CBD5E1; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fadeIn 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards; }
      `}</style>
    </div>
  );
};

export default App;
