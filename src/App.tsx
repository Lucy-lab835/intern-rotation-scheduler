import {
  BarChart3,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';

type RotationType = '必修' | '選修';

type Department = {
  name: string;
  type: RotationType;
  requiredHours: number;
  parent?: string;
  color: string;
};

type Student = {
  id: string;
  name: string;
  school?: string;
  email?: string;
  phone?: string;
};

type Rotation = {
  id: string;
  studentId: string;
  department: string;
  start: string;
  end: string;
  actualHours?: number;
};

type Leave = {
  id: string;
  studentId: string;
  date: string;
  hours: number;
  reason: string;
};

type Holiday = {
  id: string;
  date: string;
  name: string;
  type: string;
  builtin?: boolean;
};

type Store = {
  students: Student[];
  rotations: Rotation[];
  leaves: Leave[];
  holidays: Holiday[];
};

const STORAGE_KEY = 'intern-rotation-scheduler:v1';

const departments: Department[] = [
  { name: '內科', type: '必修', requiredHours: 480, color: '#2563eb' },
  { name: '一般內科', type: '必修', requiredHours: 480, parent: '內科', color: '#2563eb' },
  { name: '心臟內科', type: '必修', requiredHours: 480, parent: '內科', color: '#1d4ed8' },
  { name: '胸腔內科', type: '必修', requiredHours: 480, parent: '內科', color: '#1e40af' },
  { name: '胃腸肝膽科', type: '必修', requiredHours: 480, parent: '內科', color: '#3b82f6' },
  { name: '外科', type: '必修', requiredHours: 480, color: '#059669' },
  { name: '一般外科', type: '必修', requiredHours: 480, parent: '外科', color: '#059669' },
  { name: '骨科', type: '必修', requiredHours: 480, parent: '外科', color: '#047857' },
  { name: '泌尿科', type: '必修', requiredHours: 480, parent: '外科', color: '#10b981' },
  { name: '小兒科', type: '必修', requiredHours: 160, color: '#db2777' },
  { name: '婦產科', type: '必修', requiredHours: 160, color: '#d97706' },
  { name: '急診醫學科', type: '選修', requiredHours: 80, color: '#dc2626' },
  { name: '家庭醫學科', type: '選修', requiredHours: 80, color: '#16a34a' },
  { name: '精神科', type: '選修', requiredHours: 80, color: '#7c3aed' },
  { name: '麻醉科', type: '選修', requiredHours: 80, color: '#0891b2' },
  { name: '放射診斷科', type: '選修', requiredHours: 80, color: '#4b5563' },
];

const builtinHolidays: Holiday[] = [
  { id: 'h-2026-06-19', date: '2026-06-19', name: '端午節', type: '國定假日', builtin: true },
  { id: 'h-2026-09-25', date: '2026-09-25', name: '中秋節', type: '國定假日', builtin: true },
  { id: 'h-2026-09-28', date: '2026-09-28', name: '教師節', type: '國定假日', builtin: true },
  { id: 'h-2026-10-09', date: '2026-10-09', name: '國慶日補假', type: '補假', builtin: true },
  { id: 'h-2026-12-25', date: '2026-12-25', name: '行憲紀念日', type: '國定假日', builtin: true },
  { id: 'h-2027-01-01', date: '2027-01-01', name: '元旦', type: '國定假日', builtin: true },
  { id: 'h-2027-02-05', date: '2027-02-05', name: '除夕', type: '國定假日', builtin: true },
  { id: 'h-2027-02-08', date: '2027-02-08', name: '春節', type: '國定假日', builtin: true },
  { id: 'h-2027-02-09', date: '2027-02-09', name: '春節', type: '國定假日', builtin: true },
  { id: 'h-2027-02-10', date: '2027-02-10', name: '春節', type: '國定假日', builtin: true },
  { id: 'h-2027-04-05', date: '2027-04-05', name: '清明節', type: '國定假日', builtin: true },
];

const emptyStore: Store = {
  students: [],
  rotations: [],
  leaves: [],
  holidays: builtinHolidays,
};

const newId = () => crypto.randomUUID();

const toDate = (value: string) => new Date(`${value}T00:00:00`);

const dateKey = (date: Date) => date.toISOString().slice(0, 10);

const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;

const workdaysBetween = (start: string, end: string, holidays: Holiday[]) => {
  if (!start || !end || start > end) return 0;
  const holidaySet = new Set(holidays.map((holiday) => holiday.date));
  const current = toDate(start);
  const finish = toDate(end);
  let count = 0;

  while (current <= finish) {
    if (!isWeekend(current) && !holidaySet.has(dateKey(current))) count += 1;
    current.setDate(current.getDate() + 1);
  }

  return count;
};

const loadStore = (): Store => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore;
    const parsed = JSON.parse(raw) as Partial<Store>;
    return {
      students: parsed.students ?? [],
      rotations: parsed.rotations ?? [],
      leaves: parsed.leaves ?? [],
      holidays: parsed.holidays?.length ? parsed.holidays : builtinHolidays,
    };
  } catch {
    return emptyStore;
  }
};

const csvEscape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => {
  const body = rows.map((row) => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${body}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

function App() {
  const [store, setStore] = useState<Store>(() => loadStore());
  const [activeStudentId, setActiveStudentId] = useState<string>('');
  const [studentName, setStudentName] = useState('');
  const [studentSchool, setStudentSchool] = useState('');
  const [rotationForm, setRotationForm] = useState({
    department: departments[0].name,
    start: '',
    end: '',
    actualHours: '',
  });
  const [leaveForm, setLeaveForm] = useState({ date: '', hours: '8', reason: '' });
  const [holidayForm, setHolidayForm] = useState({ date: '', name: '', type: '自訂假日' });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    if (!activeStudentId && store.students.length) {
      setActiveStudentId(store.students[0].id);
    }
  }, [activeStudentId, store.students]);

  const activeStudent = store.students.find((student) => student.id === activeStudentId);
  const rotations = store.rotations.filter((rotation) => rotation.studentId === activeStudentId);
  const leaves = store.leaves.filter((leave) => leave.studentId === activeStudentId);

  const rows = useMemo(() => {
    let cumulativeByParent = new Map<string, number>();

    return rotations
      .slice()
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((rotation) => {
        const dept = departments.find((item) => item.name === rotation.department) ?? departments[0];
        const workdays = workdaysBetween(rotation.start, rotation.end, store.holidays);
        const plannedHours = workdays * 8;
        const leaveHours = leaves
          .filter((leave) => leave.date >= rotation.start && leave.date <= rotation.end)
          .reduce((sum, leave) => sum + leave.hours, 0);
        const actualHours = Math.max(0, rotation.actualHours ?? plannedHours - leaveHours);
        const parent = dept.parent ?? dept.name;
        const cumulative = (cumulativeByParent.get(parent) ?? 0) + actualHours;
        cumulativeByParent.set(parent, cumulative);
        const progress = Math.min(100, Math.round((cumulative / dept.requiredHours) * 100));

        return {
          ...rotation,
          dept,
          parent,
          workdays,
          plannedHours,
          leaveHours,
          actualHours,
          cumulative,
          progress,
          passed: cumulative >= dept.requiredHours,
        };
      });
  }, [leaves, rotations, store.holidays]);

  const summary = useMemo(() => {
    const grouped = new Map<string, { required: number; actual: number; color: string; type: RotationType }>();
    rows.forEach((row) => {
      const current = grouped.get(row.parent);
      grouped.set(row.parent, {
        required: row.dept.requiredHours,
        actual: (current?.actual ?? 0) + row.actualHours,
        color: row.dept.color,
        type: row.dept.type,
      });
    });
    return Array.from(grouped, ([name, value]) => ({ name, ...value }));
  }, [rows]);

  const addStudent = (event: FormEvent) => {
    event.preventDefault();
    const name = studentName.trim();
    if (!name) return;
    const student: Student = { id: newId(), name, school: studentSchool.trim() };
    setStore((current) => ({ ...current, students: [...current.students, student] }));
    setActiveStudentId(student.id);
    setStudentName('');
    setStudentSchool('');
  };

  const removeStudent = (id: string) => {
    setStore((current) => ({
      ...current,
      students: current.students.filter((student) => student.id !== id),
      rotations: current.rotations.filter((rotation) => rotation.studentId !== id),
      leaves: current.leaves.filter((leave) => leave.studentId !== id),
    }));
    if (activeStudentId === id) setActiveStudentId('');
  };

  const addRotation = (event: FormEvent) => {
    event.preventDefault();
    if (!activeStudentId || !rotationForm.start || !rotationForm.end) return;
    const rotation: Rotation = {
      id: newId(),
      studentId: activeStudentId,
      department: rotationForm.department,
      start: rotationForm.start,
      end: rotationForm.end,
      actualHours: rotationForm.actualHours ? Number(rotationForm.actualHours) : undefined,
    };
    setStore((current) => ({ ...current, rotations: [...current.rotations, rotation] }));
    setRotationForm({ department: departments[0].name, start: '', end: '', actualHours: '' });
  };

  const addLeave = (event: FormEvent) => {
    event.preventDefault();
    if (!activeStudentId || !leaveForm.date) return;
    const leave: Leave = {
      id: newId(),
      studentId: activeStudentId,
      date: leaveForm.date,
      hours: Number(leaveForm.hours),
      reason: leaveForm.reason.trim() || '請假',
    };
    setStore((current) => ({ ...current, leaves: [...current.leaves, leave] }));
    setLeaveForm({ date: '', hours: '8', reason: '' });
  };

  const addHoliday = (event: FormEvent) => {
    event.preventDefault();
    if (!holidayForm.date || !holidayForm.name.trim()) return;
    setStore((current) => ({
      ...current,
      holidays: [...current.holidays, { id: newId(), ...holidayForm, name: holidayForm.name.trim() }],
    }));
    setHolidayForm({ date: '', name: '', type: '自訂假日' });
  };

  const exportCurrentStudent = () => {
    if (!activeStudent) return;
    downloadCsv(`${activeStudent.name}-實習排程.csv`, [
      ['學生', '科別', '類型', '起日', '迄日', '工作日', '預估時數', '請假時數', '認列時數', '累計時數', '需求時數', '達成率'],
      ...rows.map((row) => [
        activeStudent.name,
        row.department,
        row.dept.type,
        row.start,
        row.end,
        row.workdays,
        row.plannedHours,
        row.leaveHours,
        row.actualHours,
        row.cumulative,
        row.dept.requiredHours,
        `${row.progress}%`,
      ]),
    ]);
  };

  const totalActual = rows.reduce((sum, row) => sum + row.actualHours, 0);
  const totalPlanned = rows.reduce((sum, row) => sum + row.plannedHours, 0);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Intern Rotation Scheduler</p>
          <h1>實習醫學生排程工具</h1>
        </div>
        <div className="header-actions">
          <button type="button" onClick={exportCurrentStudent} disabled={!activeStudent || rows.length === 0}>
            <Download size={18} />
            匯出 CSV
          </button>
          <button type="button" onClick={() => window.print()}>
            <Printer size={18} />
            列印
          </button>
        </div>
      </header>

      <section className="layout">
        <aside className="sidebar">
          <div className="panel">
            <div className="panel-title">
              <Users size={18} />
              學生名單
            </div>
            <form className="stack" onSubmit={addStudent}>
              <input value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="學生姓名" />
              <input value={studentSchool} onChange={(event) => setStudentSchool(event.target.value)} placeholder="學校或梯次" />
              <button type="submit">
                <UserPlus size={17} />
                新增學生
              </button>
            </form>
            <div className="student-list">
              {store.students.map((student) => (
                <button
                  className={student.id === activeStudentId ? 'student active' : 'student'}
                  key={student.id}
                  onClick={() => setActiveStudentId(student.id)}
                  type="button"
                >
                  <span>
                    <strong>{student.name}</strong>
                    <small>{student.school || '未填學校/梯次'}</small>
                  </span>
                  <Trash2
                    size={16}
                    onClick={(event) => {
                      event.stopPropagation();
                      removeStudent(student.id);
                    }}
                  />
                </button>
              ))}
              {store.students.length === 0 && <p className="empty">先新增一位學生開始排程。</p>}
            </div>
          </div>
        </aside>

        <section className="workspace">
          <div className="stats">
            <article>
              <CalendarDays size={20} />
              <span>輪科數</span>
              <strong>{rows.length}</strong>
            </article>
            <article>
              <BarChart3 size={20} />
              <span>預估時數</span>
              <strong>{totalPlanned}h</strong>
            </article>
            <article>
              <FileSpreadsheet size={20} />
              <span>認列時數</span>
              <strong>{totalActual}h</strong>
            </article>
          </div>

          <div className="panel">
            <div className="panel-title">
              <Plus size={18} />
              新增輪科
            </div>
            <form className="rotation-form" onSubmit={addRotation}>
              <select
                value={rotationForm.department}
                onChange={(event) => setRotationForm((current) => ({ ...current, department: event.target.value }))}
                disabled={!activeStudent}
              >
                {departments.map((department) => (
                  <option key={department.name} value={department.name}>
                    {department.name} / {department.type} / {department.requiredHours}h
                  </option>
                ))}
              </select>
              <input
                aria-label="起日"
                type="date"
                value={rotationForm.start}
                onChange={(event) => setRotationForm((current) => ({ ...current, start: event.target.value }))}
                disabled={!activeStudent}
              />
              <input
                aria-label="迄日"
                type="date"
                value={rotationForm.end}
                onChange={(event) => setRotationForm((current) => ({ ...current, end: event.target.value }))}
                disabled={!activeStudent}
              />
              <input
                min="0"
                type="number"
                value={rotationForm.actualHours}
                onChange={(event) => setRotationForm((current) => ({ ...current, actualHours: event.target.value }))}
                placeholder="手動認列時數"
                disabled={!activeStudent}
              />
              <button type="submit" disabled={!activeStudent}>
                新增
              </button>
            </form>
          </div>

          <div className="grid-two">
            <div className="panel">
              <div className="panel-title">時數達成狀態</div>
              <div className="summary-list">
                {summary.map((item) => {
                  const progress = Math.min(100, Math.round((item.actual / item.required) * 100));
                  return (
                    <article key={item.name} className="summary-row">
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          {item.type} / {item.actual}h of {item.required}h
                        </span>
                      </div>
                      <div className="progress">
                        <i style={{ width: `${progress}%`, background: item.color }} />
                      </div>
                      <b>{progress}%</b>
                    </article>
                  );
                })}
                {summary.length === 0 && <p className="empty">新增輪科後會顯示各科累計時數。</p>}
              </div>
            </div>

            <div className="panel">
              <div className="panel-title">請假與假日</div>
              <form className="compact-form" onSubmit={addLeave}>
                <input type="date" value={leaveForm.date} onChange={(event) => setLeaveForm((current) => ({ ...current, date: event.target.value }))} disabled={!activeStudent} />
                <input type="number" min="0" step="0.5" value={leaveForm.hours} onChange={(event) => setLeaveForm((current) => ({ ...current, hours: event.target.value }))} disabled={!activeStudent} />
                <input value={leaveForm.reason} onChange={(event) => setLeaveForm((current) => ({ ...current, reason: event.target.value }))} placeholder="原因" disabled={!activeStudent} />
                <button type="submit" disabled={!activeStudent}>新增請假</button>
              </form>
              <form className="compact-form" onSubmit={addHoliday}>
                <input type="date" value={holidayForm.date} onChange={(event) => setHolidayForm((current) => ({ ...current, date: event.target.value }))} />
                <input value={holidayForm.name} onChange={(event) => setHolidayForm((current) => ({ ...current, name: event.target.value }))} placeholder="假日名稱" />
                <input value={holidayForm.type} onChange={(event) => setHolidayForm((current) => ({ ...current, type: event.target.value }))} />
                <button type="submit">新增假日</button>
              </form>
            </div>
          </div>

          <div className="panel">
            <div className="panel-title">輪科明細</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>科別</th>
                    <th>期間</th>
                    <th>工作日</th>
                    <th>請假</th>
                    <th>認列</th>
                    <th>累計</th>
                    <th>狀態</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="dept-dot" style={{ background: row.dept.color }} />
                        {row.department}
                      </td>
                      <td>{row.start} 至 {row.end}</td>
                      <td>{row.workdays}</td>
                      <td>{row.leaveHours}h</td>
                      <td>{row.actualHours}h</td>
                      <td>{row.cumulative}h</td>
                      <td><span className={row.passed ? 'badge ok' : 'badge'}>{row.passed ? '已達標' : `${row.progress}%`}</span></td>
                      <td>
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => setStore((current) => ({ ...current, rotations: current.rotations.filter((item) => item.id !== row.id) }))}
                          aria-label="刪除輪科"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="empty-cell">尚無輪科資料。</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}

export default App;
