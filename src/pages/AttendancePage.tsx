import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { AttendanceRecord } from '../types/bakery';
import { formatReadableError, toISODate } from '../utils/formatters';

export const AttendancePage: React.FC = () => {
  const { employees, attendance, markAttendance } = useBakeryData();
  const [selectedDate, setSelectedDate] = useState(toISODate());
  const [actionError, setActionError] = useState<string | null>(null);

  const handleMarkAttendance = async (payload: Parameters<typeof markAttendance>[0]) => {
    setActionError(null);
    try {
      await markAttendance(payload);
    } catch (err) {
      setActionError(formatReadableError(err, 'Unable to update attendance record.'));
    }
  };

  const dateRecords = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.date === selectedDate) {
        map.set(rec.employeeId, rec);
      }
    }
    return map;
  }, [attendance, selectedDate]);

  const summary = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    for (const emp of employees) {
      const rec = dateRecords.get(emp.id);
      if (rec?.status === 'Present') present++;
      else if (rec?.status === 'Late') late++;
      else if (rec?.status === 'Absent') absent++;
      else if (rec?.status === 'Leave') leave++;
    }
    return { present, late, absent, leave };
  }, [employees, dateRecords]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-[#513729]">Attendance Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#EADCCB] font-mono-num text-xs text-[#513729]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num">
          <span className="text-[#16A34A] font-medium">Present: {summary.present}</span>
          <span className="text-[#D97706] font-medium">Late: {summary.late}</span>
          <span className="text-[#DC2626] font-medium">Absent: {summary.absent}</span>
          <span className="text-[#513729]/75 font-medium">Leave: {summary.leave}</span>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-[#DC2626]/70 hover:text-[#DC2626] cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Employee</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Check In</th>
                <th className="py-3 px-4 font-medium">Check Out</th>
                <th className="py-3 px-4 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#513729]/60">
                    Add employees in the Employees module to mark attendance.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => {
                  const rec = dateRecords.get(emp.id);
                  const currentStatus = rec?.status;
                  return (
                    <tr key={emp.id} className="hover:bg-[#FFF8EF]/50">
                      <td className="py-3 px-4 font-semibold text-[#513729]">{emp.name}</td>
                      <td className="py-3 px-4 text-[#513729]/75">{emp.role}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          {(['Present', 'Late', 'Absent', 'Leave'] as AttendanceRecord['status'][]).map((st) => {
                            const active = currentStatus === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  handleMarkAttendance({
                                    employeeId: emp.id,
                                    employeeName: emp.name,
                                    date: selectedDate,
                                    status: st,
                                    checkIn: rec?.checkIn || (st === 'Present' || st === 'Late' ? '08:30' : ''),
                                    checkOut: rec?.checkOut || '',
                                    notes: rec?.notes || '',
                                  })
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? st === 'Present'
                                      ? 'bg-[#16A34A] text-white border-[#16A34A]'
                                      : st === 'Late'
                                        ? 'bg-[#D97706] text-white border-[#D97706]'
                                        : st === 'Absent'
                                          ? 'bg-[#DC2626] text-white border-[#DC2626]'
                                          : 'bg-[#513729] text-white border-[#513729]'
                                    : 'border-[#EADCCB] text-[#513729]/80 hover:bg-[#FFF8EF]'
                                }`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          value={rec?.checkIn || ''}
                          onChange={(e) =>
                            handleMarkAttendance({
                              employeeId: emp.id,
                              employeeName: emp.name,
                              date: selectedDate,
                              status: rec?.status || 'Present',
                              checkIn: e.target.value,
                              checkOut: rec?.checkOut || '',
                              notes: rec?.notes || '',
                            })
                          }
                          className="px-2 py-1 rounded-lg border border-[#EADCCB] font-mono-num text-xs"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          value={rec?.checkOut || ''}
                          onChange={(e) =>
                            handleMarkAttendance({
                              employeeId: emp.id,
                              employeeName: emp.name,
                              date: selectedDate,
                              status: rec?.status || 'Present',
                              checkIn: rec?.checkIn || '',
                              checkOut: e.target.value,
                              notes: rec?.notes || '',
                            })
                          }
                          className="px-2 py-1 rounded-lg border border-[#EADCCB] font-mono-num text-xs"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          defaultValue={rec?.notes || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (rec?.notes || '')) {
                              handleMarkAttendance({
                                employeeId: emp.id,
                                employeeName: emp.name,
                                date: selectedDate,
                                status: rec?.status || 'Present',
                                checkIn: rec?.checkIn || '',
                                checkOut: rec?.checkOut || '',
                                notes: e.target.value,
                              });
                            }
                          }}
                          placeholder="Optional note"
                          className="w-full min-w-[140px] px-2.5 py-1 rounded-lg border border-[#EADCCB] text-xs"
                        />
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
