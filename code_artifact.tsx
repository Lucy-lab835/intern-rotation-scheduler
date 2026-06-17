import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, Calendar, FileText, BarChart3, Layout, 
  Plus, Trash2, Save, Printer, AlertTriangle, 
  CheckCircle2, Info, ChevronRight, Download, 
  Clock, MapPin, School, Mail, Phone, HeartPulse,
  Users, UserPlus, Search, FileDown, X, Scale, Wind, BookOpen, FileSpreadsheet, UploadCloud
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, doc, setDoc, getDoc, collection, 
  query, onSnapshot, addDoc, updateDoc, deleteDoc 
} from 'firebase/firestore';
import { 
  getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged 
} from 'firebase/auth';

// --- Firebase Configuration ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'intern-rotation-manager-final';

// --- 預設內建假日 (首次載入時會自動寫入資料庫以供後續自由編輯刪除) ---
const INITIAL_BUILTIN_HOLIDAYS = [
  // 115 年度 (2026)
  { date: '2026-06-19', name: '端午節', type: '國定假日', isBuiltin: true },
  { date: '2026-09-25', name: '中秋節', type: '國定假日', isBuiltin: true },
  { date: '2026-09-28', name: '教師節', type: '國定假日', isBuiltin: true },
  { date: '2026-10-09', name: '國慶日（補假）', type: '補假', isBuiltin: true },
  { date: '2026-12-25', name: '聖誕節', type: '國定假日', isBuiltin: true },
  // 116 年度 (2027)
  { date: '2027-01-01', name: '元旦', type: '國定假日', isBuiltin: true },
  { date: '2027-02-05', name: '農曆除夕', type: '國定假日', isBuiltin: true },
  { date: '2027-02-08', name: '春節初三（補假）', type: '補假', isBuiltin: true },
  { date: '2027-02-09', name: '春節初四（補假）', type: '補假', isBuiltin: true },
  { date: '2027-02-10', name: '春節初五（補假）', type: '補假', isBuiltin: true },
  { date: '2027-03-01', name: '二二八紀念日（補假）', type: '補假', isBuiltin: true },
  { date: '2027-04-02', name: '兒童節（補假）', type: '補假', isBuiltin: true },
  { date: '2027-04-05', name: '清明節', type: '國定假日', isBuiltin: true },
  { date: '2027-05-03', name: '勞動節（補假）', type: '補假', isBuiltin: true },
];

// 次專科歸屬大科對照表 (用於自動累加歸併時數)
const PARENT_MAP = {
  '內科': '內科', '神經內科': '內科', '胃腸肝膽科': '內科', '內分泌暨新陳代謝科': '內科', 
  '腎臟內科': '內科', '胸腔內科': '內科', '心臟內科': '內科', '感染科': '內科', 
  '血液腫瘤科': '內科', '過敏免疫風濕科': '內科',
  '外科': '外科', '一般外科': '外科', '大腸直腸外科': '外科', '心臟血管外科': '外科', 
  '泌尿科': '外科', '神經外科': '外科', '胸腔外科': '外科',
  '婦產科': '婦產科', '兒科': '兒科'
};

const DEPT_OPTIONS = {
  must: [
    { name: '內科', req: 480 },
    { name: '外科', req: 480 },
    { name: '婦產科', req: 160 },
    { name: '兒科', req: 160 },
  ],
  internalSub: [
    { name: '神經內科', req: 480, parent: '內科' },
    { name: '胃腸肝膽科', req: 480, parent: '內科' },
    { name: '內分泌暨新陳代謝科', req: 480, parent: '內科' },
    { name: '腎臟內科', req: 480, parent: '內科' },
    { name: '胸腔內科', req: 480, parent: '內科' },
    { name: '心臟內科', req: 480, parent: '內科' },
    { name: '感染科', req: 480, parent: '內科' },
    { name: '血液腫瘤科', req: 480, parent: '內科' },
    { name: '過敏免疫風濕科', req: 480, parent: '內科' }
  ],
  surgerySub: [
    { name: '一般外科', req: 480, parent: '外科' },
    { name: '大腸直腸外科', req: 480, parent: '外科' },
    { name: '心臟血管外科', req: 480, parent: '外科' },
    { name: '泌尿科', req: 480, parent: '外科' },
    { name: '神經外科', req: 480, parent: '外科' },
    { name: '胸腔外科', req: 480, parent: '外科' }
  ],
  elective: [
    { name: '骨科', req: 80 }, { name: '皮膚科', req: 80 }, { name: '放射診斷科', req: 80 },
    { name: '急診醫學部', req: 80 }, { name: '眼科', req: 80 }, { name: '放射腫瘤科', req: 80 },
    { name: '家庭醫學部', req: 80 }, { name: '復健科', req: 80 }, { name: '核子醫學科', req: 80 },
    { name: '耳鼻喉部', req: 80 }, { name: '心身科', req: 80 }, { name: '麻醉部', req: 80 },
    { name: '解剖病理科', req: 80 }
  ]
};

const DEPT_COLORS = {
  '內科': 'bg-blue-500', 
  '神經內科': 'bg-blue-500', '胃腸肝膽科': 'bg-blue-500', '內分泌暨新陳代謝科': 'bg-blue-500', 
  '腎臟內科': 'bg-blue-500', '胸腔內科': 'bg-blue-500', '心臟內科': 'bg-blue-500', 
  '感染科': 'bg-blue-500', '血液腫瘤科': 'bg-blue-500', '過敏免疫風濕科': 'bg-blue-500',
  '外科': 'bg-emerald-600', 
  '一般外科': 'bg-emerald-600', '大腸直腸外科': 'bg-emerald-600', '心臟血管外科': 'bg-emerald-600', 
  '泌尿科': 'bg-emerald-600', '神經外科': 'bg-emerald-600', '胸腔外科': 'bg-emerald-600',
  '婦產科': 'bg-pink-500', '兒科': 'bg-amber-600',
  '骨科': 'bg-indigo-500', '皮膚科': 'bg-orange-500', '放射診斷科': 'bg-teal-600', '急診醫學部': 'bg-rose-600',
  '眼科': 'bg-green-600', '放射腫瘤科': 'bg-cyan-700', '家庭醫學部': 'bg-lime-600', '復健科': 'bg-orange-700',
  '核子醫學科': 'bg-purple-600', '耳鼻喉部': 'bg-red-700', '心身科': 'bg-stone-600', '麻醉部': 'bg-sky-800', '解剖病理科': 'bg-gray-600'
};

const getDeptDetails = (name) => {
  const must = DEPT_OPTIONS.must.find(d => d.name === name);
  if (must) return { type: '必修', req: must.req };
  
  const internalSub = DEPT_OPTIONS.internalSub.find(d => d.name === name);
  if (internalSub) return { type: '必修', req: internalSub.req };
  
  const surgerySub = DEPT_OPTIONS.surgerySub.find(d => d.name === name);
  if (surgerySub) return { type: '必修', req: surgerySub.req };
  
  const elective = DEPT_OPTIONS.elective.find(d => d.name === name);
  if (elective) return { type: '選修', req: elective.req };
  
  return { type: '選修', req: 80 };
};

// --- Utilities ---
const isWeekend = (date) => {
  const d = new Date(date);
  return d.getDay() === 0 || d.getDay() === 6;
};

const getWorkdays = (start, end, holidays) => {
  let count = 0;
  const cur = new Date(start);
  const finish = new Date(end);
  const holSet = new Set(holidays.map(h => h.date));
  
  while (cur <= finish) {
    const dStr = cur.toISOString().split('T')[0];
    if (!isWeekend(cur) && !holSet.has(dStr)) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

const exportToExcel = (data, studentName) => {
  const headers = ["科別", "類型", "對應大科", "開始日期", "結束日期", "上班天數", "預計時數", "實際時數", "累積總工時", "法規要求", "單項達成率"];
  const rows = data.map(r => [
    r.name, 
    r.type,
    PARENT_MAP[r.name] || '其他',
    r.start, 
    r.end, 
    r.workdays, 
    r.plannedHrs, 
    r.actualHrs, 
    r.cumulativeHrs,
    r.req, 
    `${r.progress}%`
  ]);
  
  const csvContent = "\uFEFF" + headers.join(",") + "\n" + rows.map(e => e.join(",")).join("\n");
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${studentName}_受訓排程報表_${new Date().toLocaleDateString('zh-TW')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// --- Main App Component ---
const App = () => {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('students');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [students, setStudents] = useState([]);
  const [activeStudentId, setActiveStudentId] = useState(null);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  
  const [allRotations, setAllRotations] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);
  const [dbHolidays, setDbHolidays] = useState([]);
  const [notification, setNotification] = useState(null);

  // Modal / Import States
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [showImportArea, setShowImportArea] = useState(false);
  const [importText, setImportText] = useState('');

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        setError("連線驗證失敗，請重新整理頁面。");
        setLoading(false);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const userId = user.uid;

    const studentRef = collection(db, 'artifacts', appId, 'users', userId, 'students');
    const unsubStudents = onSnapshot(studentRef, (snap) => {
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      setError("資料庫讀取失敗。");
      setLoading(false);
    });

    const rotRef = collection(db, 'artifacts', appId, 'users', userId, 'rotations');
    const unsubRot = onSnapshot(rotRef, (snap) => {
      setAllRotations(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const leaveRef = collection(db, 'artifacts', appId, 'users', userId, 'leaves');
    const unsubLeave = onSnapshot(leaveRef, (snap) => {
      setAllLeaves(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const holRef = collection(db, 'artifacts', appId, 'users', userId, 'holidays');
    const unsubHol = onSnapshot(holRef, (snap) => {
      setDbHolidays(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubStudents(); unsubRot(); unsubLeave(); unsubHol();
    };
  }, [user]);

  // 115 國定假日初始匯入機制
  useEffect(() => {
    if (!user || loading) return;
    const checkAndInitHolidays = async () => {
      const userId = user.uid;
      const profRef = doc(db, 'artifacts', appId, 'users', userId, 'profile', 'main');
      const profSnap = await getDoc(profRef);
      
      let hasInit = false;
      if (profSnap.exists()) {
        hasInit = profSnap.data().hasInitializedHolidays || false;
      }
      
      if (!hasInit) {
        const colRef = collection(db, 'artifacts', appId, 'users', userId, 'holidays');
        for (const hol of INITIAL_BUILTIN_HOLIDAYS) {
          await addDoc(colRef, {
            date: hol.date,
            name: hol.name,
            type: hol.type,
            isBuiltin: true
          });
        }
        await setDoc(profRef, { hasInitializedHolidays: true }, { merge: true });
      }
    };
    checkAndInitHolidays();
  }, [user, loading]);

  const showMsg = (text, type = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const activeStudent = useMemo(() => 
    students.find(s => s.id === activeStudentId) || null, 
  [students, activeStudentId]);

  const filteredRotations = useMemo(() => allRotations.filter(r => r.studentId === activeStudentId), [allRotations, activeStudentId]);
  const filteredLeaves = useMemo(() => allLeaves.filter(l => l.studentId === activeStudentId), [allLeaves, activeStudentId]);

  // 排程數據分析（精準計算國定假日豁免與請假補時機制）
  const rotationStats = useMemo(() => {
    // 1. 先計算基本單項時數資訊
    const mapped = filteredRotations.map(r => {
      const workdays = getWorkdays(r.start, r.end, dbHolidays);
      
      // 計算如果沒有國定假日（僅扣除週末）的應上班天數
      const totalWeekdaysOnly = getWorkdays(r.start, r.end, []);
      const holidayDays = Math.max(0, totalWeekdaysOnly - workdays);
      const holidayHrs = holidayDays * parseInt(r.hpd);

      const leaveHrs = filteredLeaves.filter(l => l.rotationId === r.id).reduce((sum, l) => sum + parseInt(l.hrs), 0);
      const plannedHrs = workdays * parseInt(r.hpd);
      const actualHrs = Math.max(0, plannedHrs - leaveHrs);
      const overlap = filteredRotations.some(other => other.id !== r.id && ((r.start >= other.start && r.start <= other.end) || (r.end >= other.start && r.end <= other.end)));
      return { ...r, workdays, plannedHrs, leaveHrs, actualHrs, holidayHrs, overlap };
    });

    // 2. 依照受訓開始時間排序
    const sorted = mapped.sort((a, b) => a.start.localeCompare(b.start));

    // 3. 依序累加相同大科/科別的時數 (往前累計)
    const runningActual = {};
    const runningMaxPossible = {};
    const runningHoliday = {};

    return sorted.map(r => {
      const parentKey = PARENT_MAP[r.name] || r.name;
      if (runningActual[parentKey] === undefined) {
        runningActual[parentKey] = 0;
        runningMaxPossible[parentKey] = 0;
        runningHoliday[parentKey] = 0;
      }
      runningActual[parentKey] += r.actualHrs;
      runningMaxPossible[parentKey] += r.plannedHrs;
      runningHoliday[parentKey] += r.holidayHrs;

      const cumulativeHrs = runningActual[parentKey];
      const cumulativeMaxPossible = runningMaxPossible[parentKey];
      const cumulativeHolidayHrs = runningHoliday[parentKey];

      // 重點修改：精確計算純因國假產生的赤字。豁免額度最高不能超過「法規目標與最大可能受訓時數」的差值。
      const runningAllowedExemption = Math.max(0, Math.min(cumulativeHolidayHrs, r.req - cumulativeMaxPossible));

      // 虛擬實際時數（實際拿到 + 被豁免的國假時數，不包含請假）
      const virtualActualHrs = cumulativeHrs + runningAllowedExemption;

      // 判定達標：
      const isPassed = cumulativeHrs >= r.req;
      // 只有在虛擬實際時數達標，且非因請假多扣時，才能判定為假豁免通過
      const isHolidayExemptPassed = !isPassed && (virtualActualHrs >= r.req);

      const progress = Math.round((cumulativeHrs / r.req) * 100);

      return { 
        ...r, 
        cumulativeHrs, 
        cumulativeHolidayHrs: runningAllowedExemption, 
        progress, 
        isPassed, 
        isHolidayExemptPassed 
      };
    });
  }, [filteredRotations, dbHolidays, filteredLeaves]);

  const summary = useMemo(() => {
    const totalActual = rotationStats.reduce((sum, r) => sum + r.actualHrs, 0);
    
    // 找出所有核心必修科別
    const mustDepts = DEPT_OPTIONS.must.map(m => {
      const rotsOfDept = rotationStats.filter(r => (PARENT_MAP[r.name] || r.name) === m.name);
      if (rotsOfDept.length === 0) {
        return { name: m.name, req: m.req, actual: 0, holidayHrs: 0, isExempt: false, isPassed: false };
      }
      const lastRot = rotsOfDept[rotsOfDept.length - 1];
      return {
        name: m.name,
        req: m.req,
        actual: lastRot.cumulativeHrs,
        holidayHrs: lastRot.cumulativeHolidayHrs,
        isExempt: lastRot.isHolidayExemptPassed,
        isPassed: lastRot.isPassed || lastRot.isHolidayExemptPassed
      };
    });

    const electiveDepts = {};
    rotationStats.forEach(r => {
      if (r.type === '選修') {
        electiveDepts[r.name] = r.isPassed || r.isHolidayExemptPassed;
      }
    });
    const electiveCount = Object.values(electiveDepts).filter(passed => passed).length;

    return { 
      totalActual, 
      isTotalOk: totalActual >= 1920, 
      mustDepts, 
      allMustOk: mustDepts.every(d => d.isPassed), 
      electiveCount, 
      isElectiveOk: electiveCount >= 3 
    };
  }, [rotationStats]);

  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    if (!user || !newStudentName.trim()) return;
    try {
      const newDoc = await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'students'), { name: newStudentName.trim(), createdAt: new Date().toISOString(), hospital: '', idNumber: '' });
      setActiveStudentId(newDoc.id);
      setNewStudentName('');
      setShowAddStudent(false);
      setActiveTab('profile');
      showMsg(`學員 ${newStudentName} 已建立`);
    } catch (err) { showMsg('新增失敗', 'error'); }
  };

  const deleteStudent = async (id) => {
    if (!user) return;
    const sRots = allRotations.filter(r => r.studentId === id);
    const sLeaves = allLeaves.filter(l => l.studentId === id);
    for (const r of sRots) await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'rotations', r.id));
    for (const l of sLeaves) await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'leaves', l.id));
    await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'students', id));
    if (activeStudentId === id) setActiveStudentId(null);
    showMsg('學員資料已移除', 'info');
  };

  const saveProfile = async (data) => {
    if (!user || !activeStudentId) return;
    await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'students', activeStudentId), data);
    showMsg('個人資料已儲存');
  };

  const addRotation = async (item) => {
    if (!user || !activeStudentId) return;
    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'rotations'), { ...item, studentId: activeStudentId });
    showMsg('已新增受訓計畫');
  };

  const handleImportSchedules = async (e) => {
    e.preventDefault();
    if (!user || !activeStudentId || !importText.trim()) return;
    
    const lines = importText.split('\n');
    let addedCount = 0;
    let skippedCount = 0;

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;

      const delimiter = line.includes('\t') ? '\t' : ',';
      const parts = line.split(delimiter);

      if (parts.length < 3) {
        skippedCount++;
        continue;
      }

      const name = parts[0].trim();
      const start = parts[1].trim();
      const end = parts[2].trim();
      const hpd = parts[3] ? parseInt(parts[3].trim()) : 8;

      if (!name || isNaN(Date.parse(start)) || isNaN(Date.parse(end))) {
        skippedCount++;
        continue;
      }

      const details = getDeptDetails(name);

      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'rotations'), {
        name,
        type: details.type,
        req: details.req,
        start,
        end,
        hpd,
        studentId: activeStudentId
      });
      addedCount++;
    }

    showMsg(`批次匯入完成！成功新增 ${addedCount} 筆排程，跳過 ${skippedCount} 筆不良資料。`);
    setImportText('');
    setShowImportArea(false);
  };

  const deleteRotation = async (id) => {
    if (!user) return;
    const aLeaves = allLeaves.filter(l => l.rotationId === id);
    for (const l of aLeaves) await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'leaves', l.id));
    await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'rotations', id));
    showMsg('受訓計畫已刪除', 'info');
  };

  const addLeave = async (item) => {
    if (!user || !activeStudentId) return;
    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'leaves'), { ...item, studentId: activeStudentId });
    showMsg('請假登記完成');
  };

  const deleteLeave = async (id) => {
    if (!user) return;
    await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'leaves', id));
  };

  if (loading) return <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50"><div className="animate-spin mb-4"><HeartPulse size={48} className="text-blue-600" /></div><p className="font-semibold text-slate-600">正在同步雲端資料庫...</p></div>;
  if (error) return <div className="flex flex-col items-center justify-center min-h-screen"><p className="text-lg font-bold">{error}</p><button onClick={() => window.location.reload()} className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-xl">重新整理</button></div>;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 font-sans text-slate-900">
      <header className="bg-white border-b sticky top-0 z-40 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-200"><Users className="text-white" size={24} /></div>
            <div>
              <h1 className="text-lg font-bold leading-tight">實習醫師受訓排程管理系統</h1>
              <div className="flex items-center gap-2 mt-0.5"><span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-mono font-bold">115/06/01–116/05/31</span>{activeStudent && <span className="text-xs text-blue-600 font-bold">● 查看中：{activeStudent.name}</span>}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 no-print">
            {activeStudent && <button onClick={() => exportToExcel(rotationStats, activeStudent.name)} className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 rounded-md transition-colors"><FileDown size={16} /> 匯出 Excel</button>}
            <button onClick={() => window.print()} className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors"><Printer size={16} /> 列印/PDF</button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-6 no-print">
          <div className="bg-white rounded-2xl shadow-sm border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2"><Users size={16} /> 學員名單</h3>
              <button onClick={() => setShowAddStudent(!showAddStudent)} className={`p-1.5 rounded-full transition-colors ${showAddStudent ? 'bg-slate-100' : 'text-blue-600 hover:bg-blue-50'}`}>{showAddStudent ? <X size={18} /> : <UserPlus size={18} />}</button>
            </div>
            {showAddStudent && <form onSubmit={handleAddStudentSubmit} className="mb-4 animate-in slide-in-from-top duration-200"><div className="flex gap-2"><input autoFocus type="text" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="學員姓名..." className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/20 font-bold" /><button type="submit" className="bg-blue-600 text-white p-2 rounded-xl"><Plus size={18} /></button></div></form>}
            <div className="space-y-1">
              {students.length === 0 ? <div className="text-center py-8 text-xs text-slate-400 font-medium">尚未建立任何學員</div> : students.map(s => (
                <div key={s.id} className="group flex items-center gap-2">
                  <button onClick={() => { setActiveStudentId(s.id); if (activeTab === 'students') setActiveTab('profile'); }} className={`flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${activeStudentId === s.id ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-50'}`}><div className={`w-2 h-2 rounded-full ${activeStudentId === s.id ? 'bg-white' : 'bg-slate-300'}`}></div><span className="truncate">{s.name}</span></button>
                  <button onClick={() => setStudentToDelete(s)} className="opacity-0 group-hover:opacity-100 p-2 text-slate-300 hover:text-rose-500 transition-all"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <div className="lg:col-span-9 space-y-6">
          {!activeStudentId ? <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-20 text-center"><div className="bg-blue-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"><Users size={40} className="text-blue-500" /></div><h2 className="text-xl font-bold mb-2">請選擇或新增學員</h2><p className="text-slate-500 text-sm font-medium">點選左側名單或點選「+」新增實習學員以載入資料。</p></div> : (
            <>
              <nav className="flex gap-1 overflow-x-auto pb-2 no-print sticky top-[72px] bg-slate-50/90 backdrop-blur z-30">
                {[ { id: 'profile', icon: User, label: '學員資料' }, { id: 'schedule', icon: Calendar, label: '受訓排程' }, { id: 'leave', icon: FileText, label: '請假管理' }, { id: 'summary', icon: BarChart3, label: '時數進度' }, { id: 'holidays', icon: HeartPulse, label: '假日設定' } ].map(tab => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all shrink-0 ${activeTab === tab.id ? 'bg-white text-blue-600 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}><tab.icon size={16} /> {tab.label}</button>
                ))}
              </nav>

              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                {activeTab === 'profile' && <ProfilePanel profile={activeStudent} onSave={saveProfile} />}
                
                {activeTab === 'schedule' && (
                  <SchedulePanel 
                    rotations={rotationStats} 
                    onAdd={addRotation} 
                    onDelete={deleteRotation} 
                    showImportArea={showImportArea}
                    setShowImportArea={setShowImportArea}
                    importText={importText}
                    setImportText={setImportText}
                    handleImportSchedules={handleImportSchedules}
                  />
                )}
                
                {activeTab === 'leave' && <LeavePanel leaves={filteredLeaves} rotations={rotationStats} onAdd={addLeave} onDelete={deleteLeave} />}
                {activeTab === 'summary' && <SummaryPanel summary={summary} rotations={rotationStats} />}
                
                {activeTab === 'holidays' && (
                  <HolidayPanel 
                    customHolidays={dbHolidays} 
                    onAdd={item => addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'holidays'), { ...item, isBuiltin: false })} 
                    onDelete={id => deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'holidays', id))} 
                  />
                )}
              </div>

              {/* Threshold Footer */}
              <div className="mt-12 bg-slate-800 text-white rounded-3xl overflow-hidden shadow-xl shadow-slate-200">
                <div className="px-8 py-6">
                  <div className="flex items-center gap-3 mb-6"><Scale size={20} className="text-blue-400" /><h4 className="text-sm font-black uppercase tracking-[0.2em]">醫師法規 實習受訓時數門檻</h4></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-slate-700/50 p-4 rounded-2xl"><p className="text-[10px] font-bold text-slate-400 uppercase mb-2">內科 / 外科 (可含次專科加總)</p><p className="text-sm font-black text-white">各需 480 小時</p></div>
                    <div className="bg-slate-700/50 p-4 rounded-2xl"><p className="text-[10px] font-bold text-slate-400 uppercase mb-2">婦產科 / 兒科</p><p className="text-sm font-black text-white">各需 160 小時</p></div>
                    <div className="bg-slate-700/50 p-4 rounded-2xl"><p className="text-[10px] font-bold text-slate-400 uppercase mb-2">選修科目</p><p className="text-sm font-black text-white">至少 3 科各滿 80 小時</p></div>
                    <div className="bg-blue-600 p-4 rounded-2xl"><p className="text-[10px] font-bold text-blue-200 uppercase mb-2">全年受訓時數下限</p><p className="text-sm font-black text-white">≥ 1,920 小時</p></div>
                  </div>
                  <p className="mt-6 text-[10px] text-slate-400 italic leading-relaxed">* 註：本系統自動合算並加總次專科受訓工時。依最新規定，若因國定假日排休而使當科受訓時數未足法定門檻者，得免補時數並自動視為通過達標。請假所減少之受訓時數不在豁免之列。</p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modern Custom Delete Confirmation Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-base font-bold text-slate-800 mb-2">確認刪除學員？</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              確定要刪除學員 <span className="font-bold text-slate-700">「{studentToDelete.name}」</span> 的所有受訓計畫與請假資料嗎？此操作無法還原。
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setStudentToDelete(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button 
                onClick={() => {
                  deleteStudent(studentToDelete.id);
                  setStudentToDelete(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white transition-colors"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {notification && <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4"><div className="flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border bg-white border-green-100 text-green-800"><CheckCircle2 size={18} className="text-green-500" /><span className="text-sm font-bold">{notification.text}</span></div></div>}
    </div>
  );
};

const ProfilePanel = ({ profile, onSave }) => {
  const [local, setLocal] = useState(profile);
  useEffect(() => setLocal(profile), [profile]);
  const handleChange = (e) => setLocal({ ...local, [e.target.name]: e.target.value });
  return (
    <div className="bg-white rounded-2xl shadow-sm border p-6">
      <div className="flex items-center justify-between mb-8"><div><h3 className="text-lg font-bold text-slate-800">學員受訓基本資料</h3><p className="text-xs text-slate-400 mt-1">此資料將用於正式受訓排程報表抬頭與簽章欄位</p></div><button onClick={() => onSave(local)} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100">儲存資料</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[ { label: '學員姓名', name: 'name', icon: User }, { label: '學號 / 證號', name: 'idNumber', icon: FileText }, { label: '受訓醫院', name: 'hospital', icon: MapPin }, { label: '畢業院校', name: 'school', icon: School }, { label: '畢業年度', name: 'gradYear', icon: Calendar }, { label: '電子信箱', name: 'email', icon: Mail }, { label: '聯絡電話', name: 'phone', icon: Phone }, { label: '負責秘書', name: 'secretary', icon: User }, { label: '指導醫師', name: 'supervisor', icon: User } ].map(f => (
          <div key={f.name} className="space-y-1.5"><label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">{f.label}</label><div className="relative"><f.icon className="absolute left-3 top-3 text-slate-400" size={16} /><input type="text" name={f.name} value={local[f.name] || ''} onChange={handleChange} className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500/20 outline-none transition-all font-semibold text-slate-700" /></div></div>
        ))}
      </div>
    </div>
  );
};

const SchedulePanel = ({ 
  rotations, 
  onAdd, 
  onDelete, 
  showImportArea, 
  setShowImportArea, 
  importText, 
  setImportText, 
  handleImportSchedules 
}) => {
  const [form, setForm] = useState({ dept: '內科|必修|480', start: '2026-06-01', end: '2026-06-30', hpd: 8 });
  const handleSubmit = (e) => { 
    e.preventDefault(); 
    const [name, type, req] = form.dept.split('|'); 
    onAdd({ name, type, req: parseInt(req), start: form.start, end: form.end, hpd: parseInt(form.hpd) }); 
  };
  
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border p-6 no-print">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest">新增受訓分科排程</h3>
          <button 
            type="button"
            onClick={() => setShowImportArea(!showImportArea)}
            className="flex items-center gap-2 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3.5 py-2 rounded-xl transition-all"
          >
            {showImportArea ? <X size={14} /> : <FileSpreadsheet size={14} />}
            {showImportArea ? "關閉匯入" : "試算表批次匯入"}
          </button>
        </div>

        {showImportArea ? (
          <form onSubmit={handleImportSchedules} className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-4 animate-in slide-in-from-top-4 duration-200 mb-6">
            <div className="flex items-start gap-2.5 text-blue-800 text-xs">
              <Info size={16} className="shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">試算表匯入教學：</span>
                請在下方黏貼 Excel 受訓列表或 CSV 文字，格式需包含「科別名稱, 開始日期, 結束日期, 工時」。例如：
                <pre className="bg-white/80 p-2 rounded border mt-2 font-mono text-[10px] text-slate-600">
                  內分泌暨新陳代謝科,2026-06-01,2026-06-30,8{"\n"}
                  腎臟內科,2026-07-01,2026-07-31,8{"\n"}
                  一般外科,2026-08-01,2026-08-31,8
                </pre>
              </div>
            </div>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="將試算表內容黏貼於此..."
              className="w-full p-3 border border-slate-200 rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowImportArea(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 bg-white">取消</button>
              <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-50"><UploadCloud size={14} /> 開始排程批次匯入</button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end animate-in fade-in duration-200">
            <div className="space-y-1.5 lg:col-span-1">
              <label className="text-[11px] font-bold text-slate-400 ml-1">選擇受訓科別</label>
              <select value={form.dept} onChange={e => setForm({...form, dept: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700">
                <optgroup label="必修大科">
                  {DEPT_OPTIONS.must.map(d => <option key={d.name} value={`${d.name}|必修|${d.req}`}>{d.name}</option>)}
                </optgroup>
                <optgroup label="內科部次專科 (計入內科時數)">
                  {DEPT_OPTIONS.internalSub.map(d => <option key={d.name} value={`${d.name}|必修|${d.req}`}>{d.name}</option>)}
                </optgroup>
                <optgroup label="外科部次專科 (計入外科時數)">
                  {DEPT_OPTIONS.surgerySub.map(d => <option key={d.name} value={`${d.name}|必修|${d.req}`}>{d.name}</option>)}
                </optgroup>
                <optgroup label="選修學科">
                  {DEPT_OPTIONS.elective.map(d => <option key={d.name} value={`${d.name}|選修|${d.req}`}>{d.name}</option>)}
                </optgroup>
              </select>
            </div>
            <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">開始受訓日期</label><input type="date" value={form.start} onChange={e => setForm({...form, start: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700 font-medium" /></div>
            <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">結束受訓日期</label><input type="date" value={form.end} onChange={e => setForm({...form, end: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700 font-medium" /></div>
            <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">每日工時 (小時)</label><input type="number" value={form.hpd} min="1" max="24" onChange={e => setForm({...form, hpd: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700 font-bold" /></div>
            <button type="submit" className="bg-blue-600 text-white py-2.5 rounded-xl text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-100">新增排程</button>
          </form>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                <th className="px-6 py-4">科別名稱</th>
                <th className="px-4 py-4">排程日期區間</th>
                <th className="px-4 py-4 text-center">上班天</th>
                <th className="px-4 py-4 text-right">當期實際時數</th>
                <th className="px-4 py-4 text-right">對應法定門檻</th>
                <th className="px-4 py-4">單項累計達成率 <span className="text-[9px] text-slate-400 font-normal">(按受訓時間累計)</span></th>
                <th className="px-6 py-4 text-right no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rotations.length === 0 ? (
                <tr><td colSpan="7" className="px-6 py-12 text-center text-slate-400 font-medium">尚未安排任何科別受訓排程</td></tr>
              ) : (
                rotations.map(r => (
                  <tr key={r.id} className={`hover:bg-slate-50/50 transition-colors ${r.overlap ? 'bg-rose-50/30' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-2.5 rounded-full ${DEPT_COLORS[r.name] || 'bg-slate-400'}`}></div>
                        <div>
                          <p className="font-bold text-slate-800">{r.name}</p>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${r.type === '必修' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                            {r.type}{PARENT_MAP[r.name] && r.name !== PARENT_MAP[r.name] ? ` (屬${PARENT_MAP[r.name]})` : ''}
                          </span>
                        </div>
                        {r.overlap && <AlertTriangle size={14} className="text-rose-500" title="排程日期衝突" />}
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono text-slate-500 text-xs font-bold">{r.start} 至 {r.end}</td>
                    <td className="px-4 py-4 text-center text-slate-600 font-bold">{r.workdays} 天</td>
                    <td className="px-4 py-4 text-right">
                      <p className="font-bold text-slate-700">{r.actualHrs}h</p>
                      {r.leaveHrs > 0 && <p className="text-[10px] text-rose-500 font-black">請假扣除 -{r.leaveHrs}h</p>}
                    </td>
                    <td className="px-4 py-4 text-right text-slate-400 font-semibold">{r.req}h</td>
                    <td className="px-4 py-4 min-w-[150px]">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${r.isPassed || r.isHolidayExemptPassed ? 'bg-green-500' : 'bg-blue-500'}`} style={{width: `${Math.min(100, r.isHolidayExemptPassed ? 100 : r.progress)}%`}}></div>
                          </div>
                          <span className="text-[10px] font-black text-slate-500">{r.isHolidayExemptPassed ? 100 : r.progress}%</span>
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-bold">
                          <span className="text-slate-400">當前累計: {r.cumulativeHrs}h</span>
                          {r.isPassed ? (
                            <span className="text-green-600">✓ 達標</span>
                          ) : r.isHolidayExemptPassed ? (
                            <span className="text-teal-600 flex items-center gap-0.5" title="因國定假日豁免免補時數">✓ 達標 (假)</span>
                          ) : (
                            <span className="text-blue-500">累積中</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right no-print">
                      <button onClick={() => onDelete(r.id)} className="p-2 text-slate-300 hover:text-rose-500"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const LeavePanel = ({ leaves, rotations, onAdd, onDelete }) => {
  const [form, setForm] = useState({ rotationId: '', date: new Date().toISOString().split('T')[0], type: '事假', hrs: 8 });
  const getBadgeColor = (type) => type === '事假' ? 'bg-amber-100 text-amber-700' : type === '病假' ? 'bg-blue-100 text-blue-700' : 'bg-rose-100 text-rose-700';
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border p-6 no-print">
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">請假登記 (含事假、病假、颱風假)</h3>
        <form onSubmit={e => { e.preventDefault(); if(form.rotationId) onAdd(form); }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">對應受訓科別</label><select value={form.rotationId} onChange={e => setForm({...form, rotationId: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700"><option value="">— 請選擇受訓計畫 —</option>{rotations.map(r => <option key={r.id} value={r.id}>{r.name} ({r.start.slice(5)} ~ {r.end.slice(5)})</option>)}</select></div>
          <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">請假日期</label><input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700" /></div>
          <div className="flex gap-4"><div className="flex-1 space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">假別選擇</label><select value={form.type} onChange={e => setForm({...form, type: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none font-bold text-slate-700"><option value="事假">事假</option><option value="病假">病假</option><option value="颱風假">🌀 颱風假 (需補時數)</option></select></div><div className="w-20 space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">請假時數</label><input type="number" value={form.hrs} onChange={e => setForm({...form, hrs: e.target.value})} className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700 font-bold" /></div></div>
          <button type="submit" disabled={!form.rotationId} className="bg-slate-800 text-white py-2.5 rounded-xl text-sm font-bold hover:bg-black transition-all shadow-lg disabled:opacity-50">登記假單</button>
        </form>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border overflow-hidden"><table className="w-full text-left border-collapse"><thead><tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-widest"><th className="px-6 py-4">請假科別</th><th className="px-4 py-4">假別 / 日期</th><th className="px-4 py-4 text-center">時數</th><th className="px-4 py-4">受訓門檻狀態</th><th className="px-6 py-4 text-right"></th></tr></thead><tbody className="divide-y divide-slate-100 text-sm">
        {leaves.length === 0 ? <tr><td colSpan="5" className="px-6 py-8 text-center text-slate-400 font-medium">目前尚無請假登記紀錄</td></tr> : leaves.map(l => {
          const rot = rotations.find(r => r.id === l.rotationId);
          // 時數未足：未達標 且 無法透過國假全額豁免
          const isUnder = rot && !(rot.isPassed || rot.isHolidayExemptPassed);
          const shortfall = rot ? rot.req - (rot.cumulativeHrs + rot.cumulativeHolidayHrs) : 0;
          return (
            <tr key={l.id} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 font-bold text-slate-700">{rot?.name || '未知'}</td><td className="px-4 py-4"><div className="flex items-center gap-2"><span className={`text-[10px] px-2 py-0.5 rounded font-bold ${getBadgeColor(l.type)}`}>{l.type === '颱風假' && <Wind size={10} className="inline mr-1" />}{l.type}</span><span className="font-mono text-slate-400 text-xs font-semibold">{l.date}</span></div></td><td className="px-4 py-4 text-center font-bold">{l.hrs}h</td><td className="px-4 py-4">
              {isUnder ? (
                <span className="text-rose-600 text-[11px] font-black flex items-center gap-1 bg-rose-50 px-2 py-1 rounded-lg w-fit">
                  <AlertTriangle size={14}/> 需補足 {shortfall}h
                </span>
              ) : rot && rot.isHolidayExemptPassed ? (
                <span className="text-teal-600 text-[11px] font-bold flex items-center gap-1 bg-teal-50 px-2 py-1 rounded-lg w-fit">
                  <CheckCircle2 size={14} /> 國假豁免通過
                </span>
              ) : (
                <span className="text-emerald-600 text-[11px] font-bold flex items-center gap-1 bg-emerald-50 px-2 py-1 rounded-lg w-fit">
                  <CheckCircle2 size={14} /> 時數符合法規
                </span>
              )}
            </td><td className="px-6 py-4 text-right"><button onClick={() => onDelete(l.id)} className="p-1.5 text-slate-300 hover:text-rose-500 transition-colors"><Trash2 size={16} /></button></td></tr>
          );
        })}
      </tbody></table></div>
    </div>
  );
};

const SummaryPanel = ({ summary, rotations }) => (
  <div className="space-y-8 animate-in fade-in duration-500">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-white p-8 rounded-3xl border shadow-sm flex flex-col items-center text-center"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">年度總受訓工時 (扣除請假/颱風)</p><div className={`text-4xl font-black mb-1 ${summary.isTotalOk ? 'text-emerald-600' : 'text-blue-600'}`}>{summary.totalActual} <span className="text-base font-normal text-slate-300">/ 1920</span></div><div className="w-full h-2 bg-slate-100 rounded-full mt-6"><div className={`h-full rounded-full ${summary.isTotalOk ? 'bg-emerald-500' : 'bg-blue-500'}`} style={{width: `${Math.min(100, (summary.totalActual/1920)*100)}%`}}></div></div></div>
      <div className="bg-white p-8 rounded-3xl border shadow-sm flex flex-col items-center text-center"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">核心必修科完成度</p><div className={`text-4xl font-black mb-1 ${summary.allMustOk ? 'text-emerald-600' : 'text-amber-600'}`}>{summary.mustDepts.filter(d => d.isPassed).length} <span className="text-base font-normal text-slate-300">/ 4</span></div><div className="flex gap-2 mt-6">{summary.mustDepts.map(d => <div key={d.name} className={`w-3 h-3 rounded-full ${d.isPassed ? 'bg-green-500' : 'bg-slate-200'}`} title={d.name}></div>)}</div></div>
      <div className="bg-white p-8 rounded-3xl border shadow-sm flex flex-col items-center text-center"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">選修科目達標數</p><div className={`text-4xl font-black mb-1 ${summary.isElectiveOk ? 'text-emerald-600' : 'text-blue-600'}`}>{summary.electiveCount} <span className="text-base font-normal text-slate-300">科</span></div><p className={`text-[10px] px-3 py-1 rounded-full font-bold mt-6 ${summary.isElectiveOk ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{summary.isElectiveOk ? '已達選修標準' : `尚缺 ${Math.max(0, 3-summary.electiveCount)} 科滿80h`}</p></div>
    </div>

    {/* 第一部分：大科合併加總進度 (醫師法法定審查標準，含國假豁免判定) */}
    <div className="bg-white rounded-3xl border p-6">
      <div className="flex items-center gap-2 mb-6">
        <Scale className="text-blue-600" size={20} />
        <h3 className="text-sm font-black text-slate-700 uppercase tracking-widest">必修大科法定時數統計 (合併次專科累計，含國假豁免機制)</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {summary.mustDepts.map(d => {
          // 如果符合豁免條件，進度條顯示為綠色並顯示為 100% (因法規通過)
          const displayActual = d.isExempt ? d.req : d.actual;
          const progressPct = Math.min(100, Math.round((displayActual / d.req) * 100));
          return (
            <div key={d.name} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50">
              <div className="flex justify-between items-center mb-2">
                <div>
                  <span className="font-bold text-slate-800 text-sm">{d.name}部受訓進度</span>
                  {d.name === '內科' && <p className="text-[10px] text-slate-400 font-medium">包含：神經內、胃腸肝膽、新陳代謝、感染科等加總</p>}
                  {d.name === '外科' && <p className="text-[10px] text-slate-400 font-medium">包含：一般外、大腸直腸、心血管外、泌尿科等加總</p>}
                </div>
                <div className="text-right">
                  <span className={`text-sm font-black ${d.isPassed ? 'text-green-600' : 'text-slate-700'}`}>{d.actual}h</span>
                  <span className="text-[11px] text-slate-400"> / {d.req}h</span>
                </div>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mb-1">
                <div className={`h-full rounded-full transition-all duration-500 ${d.isPassed ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${progressPct}%` }}></div>
              </div>
              <div className="flex justify-between text-[10px] font-bold">
                {d.isExempt ? (
                  <span className="text-teal-600">達成率：{Math.round((d.actual / d.req) * 100)}% + 國假扣減豁免</span>
                ) : (
                  <span className="text-slate-400">合算達成率：{progressPct}%</span>
                )}
                
                {d.actual >= d.req ? (
                  <span className="text-green-600 flex items-center gap-1">✓ 時數完全達標</span>
                ) : d.isExempt ? (
                  <span className="text-teal-600 flex items-center gap-1">✓ 達標 (因國假免補時)</span>
                ) : (
                  <span className="text-amber-600">尚差 {d.req - d.actual}h</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>

    {/* 第二部分：各分科排程進度細項 (往前累計) */}
    <div className="bg-white rounded-3xl border p-6">
      <div className="flex items-center gap-2 mb-6">
        <BookOpen className="text-blue-600" size={20} />
        <h3 className="text-sm font-black text-slate-700 uppercase tracking-widest">分科排程進度細項 (時數依時間往前累計)</h3>
      </div>
      <div className="space-y-4">
        {rotations.length === 0 ? (
          <p className="text-center py-6 text-slate-400 text-sm font-medium">尚無安排任何排程資料</p>
        ) : (
          rotations.map(r => (
            <div key={r.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/30">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-black ${DEPT_COLORS[r.name] || 'bg-slate-500'}`}>{r.name.slice(0,1)}</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-800">{r.name}</h4>
                    <p className="text-[10px] text-slate-400">{r.type} · 計畫門檻 {r.req}h {PARENT_MAP[r.name] && r.name !== PARENT_MAP[r.name] ? `(時數已累算至 ${PARENT_MAP[r.name]})` : ''}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-black ${r.isPassed || r.isHolidayExemptPassed ? 'text-green-600' : 'text-slate-800'}`}>
                    本月實拿：{r.actualHrs}h <span className="text-xs text-slate-400 font-normal">(累計 {r.cumulativeHrs}h)</span>
                  </p>
                  <p className={`text-[10px] font-bold ${r.isPassed || r.isHolidayExemptPassed ? 'text-green-600' : 'text-rose-500'}`}>
                    {r.isPassed ? "✓ 受訓達標" : r.isHolidayExemptPassed ? "✓ 受訓達標 (國假豁免)" : `尚差 ${r.req - (r.cumulativeHrs + r.cumulativeHolidayHrs)}h`}
                  </p>
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className={`h-full ${r.isPassed || r.isHolidayExemptPassed ? 'bg-green-500' : 'bg-blue-500'}`} style={{width: `${Math.min(100, r.isHolidayExemptPassed ? 100 : r.progress)}%`}}></div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);

const HolidayPanel = ({ customHolidays, onAdd, onDelete }) => {
  const [form, setForm] = useState({ date: '', name: '', type: '院方公告' });
  
  const sortedHolidays = useMemo(() => {
    return [...customHolidays].sort((a, b) => a.date.localeCompare(b.date));
  }, [customHolidays]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border p-6">
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">新增或調整排程假日 (不需補時數)</h3>
        <p className="text-xs text-slate-400 mb-6">設定在此處的假日在計算排程受訓時數時會自動排除，不計入工時（亦不需進行補課補時）。</p>
        <form onSubmit={e => { e.preventDefault(); if(form.date && form.name) onAdd(form); setForm({ date: '', name: '', type: '院方公告' }); }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">日期</label><input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700" /></div>
          <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">假日名稱</label><input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700" placeholder="例如：院慶、校慶休診" /></div>
          <div className="space-y-1.5"><label className="text-[11px] font-bold text-slate-400 ml-1">類型</label><select value={form.type} onChange={e => setForm({...form, type: e.target.value})} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none text-slate-700 font-bold"><option value="院方公告">院方公告</option><option value="國定假日">國定假日</option><option value="其他">其他</option></select></div>
          <button type="submit" className="bg-rose-500 hover:bg-rose-600 text-white py-2.5 rounded-xl text-sm font-bold transition-all shadow-md">新增假日</button>
        </form>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border p-6">
        <h4 className="text-[10px] font-black text-slate-400 uppercase mb-4 tracking-widest">全院受訓排程假日設定總清單 (點選垃圾桶即可刪除或調整特定假日)</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedHolidays.length === 0 ? (
            <p className="col-span-full text-center py-10 text-slate-400 text-xs italic">無已登記之排程假日</p>
          ) : (
            sortedHolidays.map(h => (
              <div key={h.id} className="flex justify-between items-center p-3 rounded-xl bg-slate-50 hover:bg-slate-100/70 border border-slate-100 transition-colors">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">{h.name}</span>
                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${h.isBuiltin ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'}`}>
                      {h.isBuiltin ? '內建' : '自訂'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 mt-1">{h.date}</span>
                </div>
                <button 
                  onClick={() => onDelete(h.id)} 
                  className="p-1.5 text-slate-300 hover:text-rose-600 transition-colors"
                  title="刪除此國定假日或自訂休假"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default App;