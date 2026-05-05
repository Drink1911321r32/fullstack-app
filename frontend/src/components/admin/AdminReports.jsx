import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import {
  FiBarChart, FiTrendingUp, FiDownload, FiCalendar, FiFilter,
  FiRefreshCw, FiUsers, FiPackage, FiActivity, FiAlertTriangle,
  FiCheckCircle, FiClock, FiDollarSign, FiPieChart, FiFileText,
  FiMail, FiMapPin, FiSettings, FiShare2, FiEye, FiPrinter
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { getReportsStats } from '../../api/adminService';
import { downloadAdminReportPDF, downloadAdminReportExcel, downloadFile } from '../../api/reportService';

const AdminReports = () => {
  const [loading, setLoading] = useState(false);
  const [dateRangeType, setDateRangeType] = useState('preset'); // 'preset' or 'custom'
  const [dateRange, setDateRange] = useState('30days');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [reportType, setReportType] = useState('overview');
  const [exportFormat, setExportFormat] = useState('pdf');
  const [creditPeriod, setCreditPeriod] = useState('daily'); // daily, monthly, yearly for credit chart
  const [borrowingPeriod, setBorrowingPeriod] = useState('daily'); // daily, monthly, yearly for borrowing chart
  // Removed individual period selectors - using global dateRange only
  const [rawCreditData, setRawCreditData] = useState([]); // เก็บข้อมูล credit ดิบไว้
  const [dashboardData, setDashboardData] = useState({
    overview: {
      totalBorrowings: 0,
      activeBorrowings: 0,
      overdueBorrowings: 0,
      totalUsers: 0,
      totalEquipment: 0,
      equipmentUtilization: 0,
      averageBorrowDays: 0,
      creditUsage: 0
    },
    borrowingTrends: [],
    disbursementTrends: [],
    disbursementUsage: [],
    equipmentUsage: [],
    userActivity: [],
    creditAnalysis: [],
    topEquipment: []
  });

  // Fetch data when dateRange, reportType, creditPeriod, or borrowingPeriod changes
  useEffect(() => {
    fetchReportData();
  }, [dateRange, reportType, creditPeriod, borrowingPeriod, dateRangeType, customStartDate, customEndDate]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      // ตรวจสอบว่าถ้าเป็น custom date ต้องมีวันที่ครบ
      if (dateRangeType === 'custom' && (!customStartDate || !customEndDate)) {
        setLoading(false);
        return;
      }
      
      // Fetch all data based on global dateRange and creditPeriod
      const response = await getReportsStats(
        dateRangeType === 'custom' ? null : dateRange, 
        'all', 
        creditPeriod, 
        'all',
        dateRangeType === 'custom' ? customStartDate : null,
        dateRangeType === 'custom' ? customEndDate : null
      );
      if (response.success) {
        // เก็บข้อมูล credit ดิบไว้
        setRawCreditData(response.data.creditAnalysis || []);
        
        // อัปเดต dashboard data โดยไม่รวม creditAnalysis ที่จะถูก process แยก
        setDashboardData({
          ...response.data,
          creditAnalysis: response.data.creditAnalysis || []
        });
      } else {
        toast.error('ไม่สามารถดึงข้อมูลรายงานได้');
      }
    } catch (error) {
      console.error('Error fetching report data:', error);
      toast.error('เกิดข้อผิดพลาดในการดึงข้อมูลรายงาน');
    } finally {
      setLoading(false);
    }
  };

  // Chart colors
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

  const exportReport = async () => {
    try {
      setLoading(true);
      
      // ตรวจสอบว่าถ้าเป็น custom date ต้องมีวันที่ครบ
      if (dateRangeType === 'custom' && (!customStartDate || !customEndDate)) {
        toast.error('กรุณาเลือกวันที่เริ่มต้นและสิ้นสุด');
        setLoading(false);
        return;
      }
      
      const dateLabel = dateRangeType === 'custom' 
        ? `${customStartDate}_to_${customEndDate}` 
        : dateRange;
      
      if (exportFormat === 'pdf') {
        toast.info('กำลังสร้างรายงาน PDF...');
        const blob = await downloadAdminReportPDF(
          dateRangeType === 'custom' ? null : dateRange,
          dateRangeType === 'custom' ? customStartDate : null,
          dateRangeType === 'custom' ? customEndDate : null,
          {
            equipmentPeriod: 'all',
            creditPeriod,
            borrowingPeriod,
            disbursementPeriod: 'all'
          }
        );
        const filename = `admin-report-${dateLabel}-${new Date().getTime()}.pdf`;
        downloadFile(blob, filename);
        toast.success('ดาวน์โหลดรายงาน PDF สำเร็จ');
      } else if (exportFormat === 'excel') {
        toast.info('กำลังสร้างรายงาน Excel...');
        const blob = await downloadAdminReportExcel(
          dateRangeType === 'custom' ? null : dateRange,
          dateRangeType === 'custom' ? customStartDate : null,
          dateRangeType === 'custom' ? customEndDate : null,
          {
            equipmentPeriod: 'all',
            creditPeriod,
            borrowingPeriod,
            disbursementPeriod: 'all'
          }
        );
        const filename = `admin-report-${dateLabel}-${new Date().getTime()}.xlsx`;
        downloadFile(blob, filename);
        toast.success('ดาวน์โหลดรายงาน Excel สำเร็จ');
      }
    } catch (error) {
      console.error('Error exporting report:', error);
      toast.error('ไม่สามารถดาวน์โหลดรายงานได้');
    } finally {
      setLoading(false);
    }
  };

  // Aggregate borrowing trends data based on selected period
  const getAggregatedTrends = () => {
    if (!dashboardData.borrowingTrends || dashboardData.borrowingTrends.length === 0) {
      return [];
    }

    // ตรวจสอบว่ามีข้อมูลจริงหรือทุกค่าเป็น 0
    const hasRealData = dashboardData.borrowingTrends.some(item => 
      (item.borrowings > 0 || item.returns > 0 || item.overdue > 0)
    );

    // ถ้าทุกค่าเป็น 0 ให้ return empty array เพื่อแสดง empty state
    if (!hasRealData) {
      return [];
    }

    // If daily, return raw data
    if (borrowingPeriod === 'daily') {
      return dashboardData.borrowingTrends;
    }

    // Aggregate by month or year
    const aggregated = {};

    dashboardData.borrowingTrends.forEach(item => {
      let dateStr = item.date;
      if (typeof dateStr === 'object' && dateStr !== null) {
        dateStr = new Date(dateStr).toISOString().split('T')[0];
      } else if (typeof dateStr === 'string' && dateStr.includes('T')) {
        dateStr = dateStr.split('T')[0];
      }

      const [year, month, day] = dateStr.split('-');
      let key;

      if (borrowingPeriod === 'monthly') {
        key = `${year}-${month}`;
      } else if (borrowingPeriod === 'yearly') {
        key = year;
      }

      if (!aggregated[key]) {
        aggregated[key] = {
          date: key,
          borrowings: 0,
          returns: 0,
          overdue: 0
        };
      }

      aggregated[key].borrowings += item.borrowings || 0;
      aggregated[key].returns += item.returns || 0;
      aggregated[key].overdue += item.overdue || 0;
    });

    return Object.values(aggregated).sort((a, b) => a.date.localeCompare(b.date));
  };

  // Aggregate credit data based on selected period
  const getAggregatedCreditData = () => {
    if (!rawCreditData || rawCreditData.length === 0) {
      return [];
    }

    // ตรวจสอบว่ามีข้อมูลจริงหรือทุกค่าเป็น 0 (และไม่ใช่ fallback data)
    const hasRealData = rawCreditData.some(item => 
      (item.earned > 0 || item.spent > 0 || item.balance > 0) && 
      item.period !== '2025-12-01' // ไม่นับ fallback data
    );

    // ถ้าทุกค่าเป็น 0 หรือเป็น fallback data ให้ return empty array
    if (!hasRealData) {
      return [];
    }

    // If daily, return raw data
    if (creditPeriod === 'daily') {
      return rawCreditData;
    }

    const aggregated = {};

    rawCreditData.forEach(item => {
      let periodStr = item.period;
      if (typeof periodStr === 'object' && periodStr !== null) {
        periodStr = new Date(periodStr).toISOString().split('T')[0];
      } else if (typeof periodStr === 'string' && periodStr.includes('T')) {
        periodStr = periodStr.split('T')[0];
      }

      const [year, month, day] = periodStr.split('-');
      let key;

      if (creditPeriod === 'monthly') {
        key = `${year}-${month}`;
      } else if (creditPeriod === 'yearly') {
        key = year;
      }

      if (!aggregated[key]) {
        aggregated[key] = {
          period: key,
          earned: 0,
          spent: 0,
          balance: 0,
          latestDate: periodStr
        };
      }

      aggregated[key].earned += item.earned || 0;
      aggregated[key].spent += item.spent || 0;
      
      if (periodStr >= aggregated[key].latestDate) {
        aggregated[key].balance = item.balance || 0;
        aggregated[key].latestDate = periodStr;
      }
    });

    return Object.values(aggregated)
      .sort((a, b) => a.period.localeCompare(b.period))
      .map(({ latestDate, ...rest }) => rest);
  };

  // Removed disbursement period functions - using raw data directly
  
  // Format date label based on borrowing period
  const formatDateLabel = (value) => {
    if (!value) return '';
    
    try {
      if (borrowingPeriod === 'daily') {
        const date = new Date(value);
        if (isNaN(date.getTime())) return value;
        return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }).replace(' พ.ศ. ', ' ');
      } else if (borrowingPeriod === 'monthly') {
        const [year, month] = value.split('-');
        if (!year || !month) return value;
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        if (isNaN(date.getTime())) return value;
        const formatted = date.toLocaleDateString('th-TH', { month: 'short', year: 'numeric' });
        return formatted.replace(' พ.ศ. ', ' ');
      } else if (borrowingPeriod === 'yearly') {
        const buddhistYear = parseInt(value) + 543;
        if (isNaN(buddhistYear)) return value;
        return buddhistYear.toString();
      }
    } catch (error) {
      console.error('Error formatting date label:', error, value);
    }
    return value;
  };

  // Format tooltip label based on borrowing period
  const formatTooltipLabel = (value) => {
    if (!value) return '';
    
    try {
      if (borrowingPeriod === 'daily') {
        return new Date(value).toLocaleDateString('th-TH');
      } else if (borrowingPeriod === 'monthly') {
        const [year, month] = value.split('-');
        if (!year || !month) return value;
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        if (isNaN(date.getTime())) return value;
        return date.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
      } else if (borrowingPeriod === 'yearly') {
        const buddhistYear = parseInt(value) + 543;
        if (isNaN(buddhistYear)) return value;
        return `ปี ${buddhistYear}`;
      }
    } catch (error) {
      console.error('Error formatting tooltip label:', error, value);
    }
    return value;
  };

  // Get X-axis label for borrowing chart based on selected period
  const getBorrowingXAxisLabel = () => {
    if (borrowingPeriod === 'daily') return 'วันที่';
    if (borrowingPeriod === 'monthly') return 'เดือน';
    if (borrowingPeriod === 'yearly') return 'ปี';
    return 'ช่วงเวลา';
  };

  // Get X-axis label for credit chart
  const getCreditXAxisLabel = () => {
    if (creditPeriod === 'daily') return 'วันที่';
    if (creditPeriod === 'monthly') return 'เดือน';
    if (creditPeriod === 'yearly') return 'ปี';
    return 'ช่วงเวลา';
  };

  // Format credit period label based on selected period
  const formatCreditPeriodLabel = (value) => {
    if (!value) return '';
    
    try {
      if (creditPeriod === 'daily') {
        const date = new Date(value);
        if (isNaN(date.getTime())) return value;
        return date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }).replace(' พ.ศ. ', ' ');
      } else if (creditPeriod === 'monthly') {
        const [year, month] = value.split('-');
        if (!year || !month) return value;
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        if (isNaN(date.getTime())) return value;
        const formatted = date.toLocaleDateString('th-TH', { month: 'short', year: 'numeric' });
        return formatted.replace(' พ.ศ. ', ' ');
      } else if (creditPeriod === 'yearly') {
        const buddhistYear = parseInt(value) + 543;
        if (isNaN(buddhistYear)) return value;
        return buddhistYear.toString();
      }
    } catch (error) {
      console.error('Error formatting credit period label:', error, value);
    }
    return value;
  };

  // Get filtered and sorted equipment usage data
  const getFilteredEquipmentUsage = () => {
    if (!dashboardData.equipmentUsage || dashboardData.equipmentUsage.length === 0) {
      return [];
    }

    let filtered = [...dashboardData.equipmentUsage];
    
    // Sort by count (most to least)
    filtered.sort((a, b) => b.count - a.count);
    
    return filtered;
  };

  // Get filtered disbursement usage data (sorted by count descending)
  const getFilteredDisbursementUsage = () => {
    if (!dashboardData.disbursementUsage || dashboardData.disbursementUsage.length === 0) {
      return [];
    }

    let filtered = [...dashboardData.disbursementUsage];
    
    // Sort by count (most to least)
    filtered.sort((a, b) => b.count - a.count);
    
    return filtered;
  };

  if (loading) {
    return (
      <div className="bg-gray-50 min-h-screen p-2 sm:p-4 md:p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-emerald-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 text-lg font-medium">กำลังโหลดข้อมูลรายงาน...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-lg sm:rounded-xl md:rounded-2xl shadow-lg sm:shadow-xl p-3 sm:p-4 md:p-6 text-white">
          {/* Desktop Layout */}
          <div className="hidden md:flex md:flex-col md:gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="bg-white/20 backdrop-blur-sm p-3 rounded-lg border border-white/30 flex-shrink-0">
                  <FiBarChart className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-xl md:text-2xl font-bold text-white mb-1">รายงานและสถิติ</h1>
                  <p className="text-emerald-100 text-sm mb-2">วิเคราะห์ข้อมูลการใช้งานระบบ</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="bg-white/20 px-2.5 py-1 rounded-full border border-white/30 inline-flex items-center">
                      <FiActivity className="w-3.5 h-3.5 mr-1" />
                      ยืม: {dashboardData.overview.totalBorrowings}
                    </span>
                    <span className="bg-white/20 px-2.5 py-1 rounded-full border border-white/30 inline-flex items-center">
                      <FiUsers className="w-3.5 h-3.5 mr-1" />
                      ผู้ใช้: {dashboardData.overview.totalUsers}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="flex items-center space-x-2">
                <label className="text-white text-sm font-medium">ประเภท:</label>
                <select
                  value={dateRangeType}
                  onChange={(e) => {
                    setDateRangeType(e.target.value);
                    if (e.target.value === 'preset') {
                      setCustomStartDate('');
                      setCustomEndDate('');
                    }
                  }}
                  className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-xl px-3 py-2 text-white placeholder-white/70 focus:ring-2 focus:ring-white/50 text-sm"
                >
                  <option value="preset" className="text-gray-800">ช่วงเวลาที่กำหนด</option>
                  <option value="custom" className="text-gray-800">กำหนดเอง</option>
                </select>
              </div>
              
              {dateRangeType === 'preset' ? (
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-white/50"
                >
                  <option value="7days" className="text-gray-800">7 วันล่าสุด</option>
                  <option value="30days" className="text-gray-800">30 วันล่าสุด</option>
                  <option value="3months" className="text-gray-800">3 เดือนล่าสุด</option>
                  <option value="1year" className="text-gray-800">1 ปีล่าสุด</option>
                </select>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-2 focus:ring-white/50"
                  />
                  <span className="text-white text-xs">-</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    min={customStartDate}
                    className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-2 focus:ring-white/50"
                  />
                </div>
              )}
              
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value)}
                className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-white/50"
              >
                <option value="pdf" className="text-gray-800">PDF</option>
                <option value="excel" className="text-gray-800">Excel</option>
              </select>
              <button
                onClick={fetchReportData}
                className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-all backdrop-blur-sm border border-white/30"
              >
                <FiRefreshCw className="w-4 h-4 text-white" />
              </button>
              <button
                onClick={exportReport}
                disabled={loading}
                className="bg-white/20 hover:bg-white/30 px-3 py-2 rounded-lg transition-all backdrop-blur-sm border border-white/30 flex items-center gap-2 disabled:opacity-50 text-sm"
              >
                <FiDownload className="w-4 h-4" />
                ส่งออก
              </button>
            </div>
          </div>

          {/* Mobile Layout */}
          <div className="md:hidden space-y-3">
            {/* Row 1: Header */}
            <div className="flex items-start gap-2">
              <div className="bg-white/20 backdrop-blur-sm p-2 rounded-lg border border-white/30 flex-shrink-0">
                <FiBarChart className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-base font-bold text-white">รายงานและสถิติ</h1>
                <p className="text-emerald-100 text-xs">วิเคราะห์ข้อมูลการใช้งานระบบ</p>
              </div>
            </div>

            {/* Row 2: Badges - Horizontal Scroll */}
            <div className="overflow-x-auto -mx-3 px-3">
              <div className="flex gap-2 pb-1">
                <span className="bg-white/20 px-3 py-1 rounded-full border border-white/30 inline-flex items-center text-xs whitespace-nowrap flex-shrink-0">
                  <FiActivity className="w-3 h-3 mr-1" />
                  ยืม: {dashboardData.overview.totalBorrowings}
                </span>
                <span className="bg-white/20 px-3 py-1 rounded-full border border-white/30 inline-flex items-center text-xs whitespace-nowrap flex-shrink-0">
                  <FiUsers className="w-3 h-3 mr-1" />
                  ผู้ใช้: {dashboardData.overview.totalUsers}
                </span>
              </div>
            </div>

            {/* Row 3: Controls - Horizontal Scroll */}
            <div className="overflow-x-auto -mx-3 px-3">
              <div className="flex gap-2 pb-1">
                <select
                  value={dateRangeType}
                  onChange={(e) => {
                    setDateRangeType(e.target.value);
                    if (e.target.value === 'preset') {
                      setCustomStartDate('');
                      setCustomEndDate('');
                    }
                  }}
                  className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 text-white text-xs focus:ring-2 focus:ring-white/50 flex-shrink-0 min-w-[140px]"
                >
                  <option value="preset" className="text-gray-800">ช่วงเวลาที่กำหนด</option>
                  <option value="custom" className="text-gray-800">กำหนดเอง</option>
                </select>
                
                {dateRangeType === 'preset' ? (
                  <select
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                    className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 text-white text-xs focus:ring-2 focus:ring-white/50 flex-shrink-0 min-w-[120px]"
                  >
                    <option value="7days" className="text-gray-800">7 วันล่าสุด</option>
                    <option value="30days" className="text-gray-800">30 วันล่าสุด</option>
                    <option value="3months" className="text-gray-800">3 เดือนล่าสุด</option>
                    <option value="1year" className="text-gray-800">1 ปีล่าสุด</option>
                  </select>
                ) : (
                  <>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-2 focus:ring-white/50 flex-shrink-0"
                    />
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      min={customStartDate}
                      className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-2 focus:ring-white/50 flex-shrink-0"
                    />
                  </>
                )}
                
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                  className="bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 text-white text-xs focus:ring-2 focus:ring-white/50 flex-shrink-0 min-w-[80px]"
                >
                  <option value="pdf" className="text-gray-800">PDF</option>
                  <option value="excel" className="text-gray-800">Excel</option>
                </select>
                <button
                  onClick={fetchReportData}
                  className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-all backdrop-blur-sm border border-white/30 flex-shrink-0"
                >
                  <FiRefreshCw className="w-4 h-4 text-white" />
                </button>
                <button
                  onClick={exportReport}
                  disabled={loading}
                  className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-all backdrop-blur-sm border border-white/30 disabled:opacity-50 flex-shrink-0"
                >
                  <FiDownload className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Borrowing Trends */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">แนวโน้มการยืม-คืน</h2>
                <p className="text-gray-600 text-sm mt-1">การยืมและการคืนตามช่วงเวลาที่เลือก</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={borrowingPeriod}
                  onChange={(e) => setBorrowingPeriod(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                >
                  <option value="daily">รายวัน</option>
                  <option value="monthly">รายเดือน</option>
                  <option value="yearly">รายปี</option>
                </select>
                <FiBarChart className="w-6 h-6 text-gray-400" />
              </div>
            </div>
            <div style={{ width: '100%', height: '380px', minHeight: '380px' }}>
              {getAggregatedTrends().length > 0 ? (
                <ResponsiveContainer width="100%" height={380} key={`borrowing-${dateRange}-${borrowingPeriod}-${dateRangeType}`}>
                  <BarChart data={getAggregatedTrends()} margin={{ top: 5, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis 
                  dataKey="date" 
                  stroke="#6b7280"
                  fontSize={11}
                  angle={-45}
                  textAnchor="end"
                  height={90}
                  tickFormatter={formatDateLabel}
                  label={{ value: getBorrowingXAxisLabel(), position: 'insideBottom', offset: -5, style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                />
                <YAxis 
                  stroke="#6b7280" 
                  fontSize={12}
                  label={{ value: 'จำนวนรายการ', angle: -90, position: 'insideLeft', style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                  labelFormatter={formatTooltipLabel}
                />
                <Legend wrapperStyle={{ paddingTop: '10px' }} />
                <Bar 
                  dataKey="borrowings" 
                  fill="#3b82f6" 
                  name="การยืม"
                  radius={[4, 4, 0, 0]}
                />
                <Bar 
                  dataKey="returns" 
                  fill="#10b981" 
                  name="การคืน"
                  radius={[4, 4, 0, 0]}
                />
                <Bar 
                  dataKey="overdue" 
                  fill="#ef4444" 
                  name="เกินกำหนด"
                  radius={[4, 4, 0, 0]}
                />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
              <div className="flex items-center justify-center h-[380px] text-gray-400">
                  <div className="text-center">
                    <FiBarChart className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                    <p className="text-lg font-medium">ยังไม่มีข้อมูลการยืม-คืน</p>
                    <p className="text-sm mt-2">ข้อมูลจะแสดงเมื่อมีการทำรายการยืม-คืนอุปกรณ์</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Equipment Usage */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">การใช้งานตามประเภท</h2>
                <p className="text-gray-600 text-sm mt-1">10 อันดับประเภทที่ถูกยืมตามช่วงเวลาที่เลือก</p>
              </div>
              <FiPieChart className="w-6 h-6 text-gray-400" />
            </div>
            <div style={{ width: '100%', height: '380px', minHeight: '380px' }}>
              <ResponsiveContainer width="100%" height={380} key={`equipment-${dateRange}-${dateRangeType}`}>
              <PieChart>
                <Pie
                  data={getFilteredEquipmentUsage()}
                  cx="50%"
                  cy="50%"
                  labelLine
                  outerRadius={90}
                  fill="#8884d8"
                  dataKey="count"
                  label={({ payload }) => `${parseFloat(payload.percentage || 0).toFixed(1)}%`}
                >
                  {getFilteredEquipmentUsage().map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    maxWidth: '280px',
                    padding: '10px'
                  }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      const topEquipments = data.topEquipments?.slice(0, 5) || []; // แสดงแค่ 5 อันดับแรก
                      return (
                        <div className="bg-white p-2 rounded-lg shadow-lg border border-gray-200">
                          <p className="font-bold text-gray-900 mb-1.5 text-sm">{data.category}</p>
                          <p className="text-xs text-gray-700 mb-1">
                            ยืมทั้งหมด: <span className="font-semibold">{data.count} ครั้ง</span> ({data.percentage}%)
                          </p>
                          {topEquipments.length > 0 && (
                            <div className="mt-1.5 pt-1.5 border-t border-gray-200">
                              <p className="text-xs font-semibold text-gray-600 mb-1">5 อันดับยอดนิยม:</p>
                              <div className="space-y-0.5">
                                {topEquipments.map((eq, idx) => (
                                  <div key={idx} className="flex justify-between text-xs text-gray-600">
                                    <span className="truncate mr-2 max-w-[160px]">{idx + 1}. {eq.name}</span>
                                    <span className="font-semibold text-blue-600 whitespace-nowrap">{eq.borrowCount} ครั้ง</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36}
                  formatter={(value, entry) => entry.payload.category}
                />
              </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Disbursement Usage by Type */}
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">การเบิกจ่ายตามประเภท</h2>
              <p className="text-gray-600 text-sm mt-1">10 อันดับประเภทที่ถูกเบิกจ่ายตามช่วงเวลาที่เลือก</p>
            </div>
            <FiPackage className="w-6 h-6 text-gray-400" />
          </div>
          <div style={{ width: '100%', height: '380px', minHeight: '380px' }}>
            <ResponsiveContainer width="100%" height={380} key={`disbursement-${dateRange}-${dateRangeType}`}>
            <PieChart>
              <Pie
                data={getFilteredDisbursementUsage()}
                cx="50%"
                cy="50%"
                labelLine
                outerRadius={90}
                fill="#8884d8"
                dataKey="count"
                label={({ payload }) => `${parseFloat(payload.percentage || 0).toFixed(1)}%`}
              >
                {getFilteredDisbursementUsage().map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{
                  backgroundColor: '#f9fafb',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  maxWidth: '280px',
                  padding: '10px'
                }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    const topEquipments = data.topEquipments?.slice(0, 5) || []; // แสดงแค่ 5 อันดับแรก
                    return (
                      <div className="bg-white p-2 rounded-lg shadow-lg border border-gray-200">
                        <p className="font-bold text-gray-900 mb-1.5 text-sm">{data.category}</p>
                        <p className="text-xs text-gray-700 mb-1">
                          เบิกทั้งหมด: <span className="font-semibold">{data.count} ครั้ง</span> ({data.percentage}%)
                        </p>
                        <p className="text-xs text-gray-700 mb-1">
                          จำนวน: <span className="font-semibold">{data.totalQuantity || 0} ชิ้น</span>
                        </p>
                        {topEquipments.length > 0 && (
                          <div className="mt-1.5 pt-1.5 border-t border-gray-200">
                            <p className="text-xs font-semibold text-gray-600 mb-1">5 อันดับที่เบิกบ่อย:</p>
                            <div className="space-y-0.5">
                              {topEquipments.map((eq, idx) => (
                                <div key={idx} className="flex justify-between text-xs text-gray-600">
                                  <span className="truncate mr-2 max-w-[140px]">{idx + 1}. {eq.name}</span>
                                  <span className="font-semibold text-purple-600 whitespace-nowrap text-2xs">{eq.disbursementCount} ครั้ง ({eq.totalQuantity} ชิ้น)</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36}
                formatter={(value, entry) => entry.payload.category}
              />
            </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* User Activity & Credit Analysis */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Faculty & Major Borrowing Activity */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">การยืมแยกตามคณะและสาขา</h2>
                <p className="text-gray-600 text-sm mt-1">คณะและสาขาที่มีการยืมมากที่สุด (Top 7)</p>
              </div>
              <FiUsers className="w-6 h-6 text-gray-400" />
            </div>
            <div style={{ width: '100%', height: '400px', minHeight: '400px' }}>
              <ResponsiveContainer width="100%" height={400} key={`user-activity-${dateRange}-${dateRangeType}`}>
              <BarChart data={dashboardData.userActivity.slice(0, 7)} margin={{ bottom: 20, left: 10, right: 10, top: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis 
                  dataKey="department" 
                  stroke="#6b7280"
                  fontSize={10}
                  angle={-25}
                  textAnchor="end"
                  height={120}
                  interval={0}
                  tick={{ width: 120 }}
                  label={{ value: 'คณะ/สาขา', position: 'insideBottom', offset: -15, style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                />
                <YAxis 
                  stroke="#6b7280" 
                  fontSize={12}
                  label={{ value: 'จำนวน', angle: -90, position: 'insideLeft', style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px'
                  }}
                  formatter={(value, name) => {
                    if (name === 'users') return [value, 'จำนวนนักศึกษา'];
                    if (name === 'borrowings') return [value, 'จำนวนการยืม'];
                    return [value, name];
                  }}
                />
                <Legend 
                  wrapperStyle={{ paddingTop: '10px' }}
                  formatter={(value) => {
                    if (value === 'users') return 'จำนวนนักศึกษา';
                    if (value === 'borrowings') return 'จำนวนการยืม';
                    return value;
                  }}
                />
                <Bar dataKey="users" fill="#3b82f6" name="users" radius={[4, 4, 0, 0]} />
                <Bar dataKey="borrowings" fill="#10b981" name="borrowings" radius={[4, 4, 0, 0]} />
              </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Credit Analysis */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">การใช้เครดิต</h2>
                <p className="text-gray-600 text-sm mt-1">การได้รับและใช้เครดิตตามช่วงเวลาที่เลือก</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={creditPeriod}
                  onChange={(e) => setCreditPeriod(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                >
                  <option value="daily">รายวัน</option>
                  <option value="monthly">รายเดือน</option>
                  <option value="yearly">รายปี</option>
                </select>
                <FiDollarSign className="w-6 h-6 text-gray-400" />
              </div>
            </div>
            {dashboardData.creditAnalysis && dashboardData.creditAnalysis.length > 0 ? (
              <div style={{ width: '100%', height: '380px', minHeight: '380px' }}>
                <ResponsiveContainer width="100%" height={380} key={`credit-${dateRange}-${creditPeriod}-${dateRangeType}`}>
                <BarChart data={getAggregatedCreditData()} margin={{ top: 5, right: 20, left: 10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis 
                    dataKey="period" 
                    stroke="#6b7280" 
                    fontSize={12}
                    tickFormatter={formatCreditPeriodLabel}
                    label={{ value: getCreditXAxisLabel(), position: 'insideBottom', offset: -5, style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                  />
                  <YAxis 
                    stroke="#6b7280" 
                    fontSize={12}
                    label={{ value: 'จำนวนเครดิต', angle: -90, position: 'insideLeft', style: { fontSize: 12, fontWeight: 600, fill: '#374151' } }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '10px' }} />
                  <Bar
                    dataKey="balance"
                    fill="#3b82f6"
                    name="เครดิตสุทธิ"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="earned"
                    fill="#10b981"
                    name="ได้รับเครดิต"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="spent"
                    fill="#ef4444"
                    name="ใช้เครดิต"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-gray-400">
                <div className="text-center">
                  <FiDollarSign className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <p className="text-lg font-medium">ยังไม่มีข้อมูลการใช้เครดิต</p>
                  <p className="text-sm mt-2">ข้อมูลจะแสดงเมื่อมีการทำธุรกรรมเครดิต</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Equipment - Full Width */}
        <div className="mb-8">
          <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">อุปกรณ์ยอดนิยม</h2>
                  <p className="text-gray-600 text-sm mt-1">อุปกรณ์ที่ถูกยืมมากที่สุด</p>
                </div>
                <FiPackage className="w-6 h-6 text-gray-400" />
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {dashboardData.topEquipment.map((equipment, index) => (
                  <div key={index} className="flex items-start justify-between p-4 bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-100 hover:shadow-md transition-shadow">
                    <div className="flex items-start space-x-3 flex-1 min-w-0 pr-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold shadow-md flex-shrink-0 ${
                        index === 0 ? 'bg-gradient-to-br from-yellow-400 to-yellow-600' :
                        index === 1 ? 'bg-gradient-to-br from-gray-300 to-gray-500' :
                        index === 2 ? 'bg-gradient-to-br from-orange-400 to-orange-600' : 'bg-gradient-to-br from-blue-400 to-blue-600'
                      }`}>
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-sm break-words leading-relaxed">{equipment.name}</p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xl font-bold text-blue-600">{equipment.borrowCount}</p>
                      <p className="text-xs text-gray-500">ครั้ง</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminReports;