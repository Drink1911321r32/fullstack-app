import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FiUsers, FiBox, FiCreditCard, FiActivity,
  FiServer, FiAlertCircle, FiCheckCircle, FiBarChart,
  FiPackage, FiShoppingBag, FiArrowUp, FiArrowDown, FiRefreshCw,
  FiCalendar, FiBell, FiStar, FiZap, FiTrendingUp, FiClock, FiEye
} from 'react-icons/fi';
import { getDashboardStats } from '../../api/adminService';
import { getLocalDateString } from '../../utils';
import { STORAGE_KEYS } from '../../constants';
import Loading from '../common/Loading';

const StatCard = ({ title, value, icon: Icon, gradient, trend, trendValue, subtitle, delay = 0 }) => (
  <div
    className={`relative overflow-hidden rounded-lg sm:rounded-xl md:rounded-2xl p-3 sm:p-4 md:p-6 text-white shadow-md sm:shadow-lg md:shadow-xl hover:shadow-lg sm:hover:shadow-xl md:hover:shadow-2xl transition-all duration-300 ${gradient}`}
    style={{ animationDelay: `${delay}ms` }}
  >
    <div className="relative z-10 flex flex-col h-full">
      <div className="flex items-start justify-between mb-2 sm:mb-3">
        <div className="p-1.5 sm:p-2 md:p-2.5 bg-white/20 backdrop-blur-sm rounded-lg sm:rounded-lg md:rounded-xl">
          <Icon className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
        </div>
        {trend && (
          <div className={`flex items-center space-x-0.5 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full text-xs font-bold ${trend === 'up' ? 'bg-green-400/40' : 'bg-red-400/40'}`}>
            {trend === 'up' ? <FiArrowUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> : <FiArrowDown className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
            <span className="hidden sm:inline text-xs">{trendValue}</span>
          </div>
        )}
      </div>
      <p className="text-2xs sm:text-xs font-semibold text-white/90 mb-1 tracking-wide uppercase line-clamp-2">{title}</p>
      <p className="text-lg sm:text-2xl md:text-3xl font-black tracking-tight leading-tight mb-1 sm:mb-2">{value}</p>
      {subtitle && <p className="text-2xs sm:text-xs text-white/80 font-medium line-clamp-1">{subtitle}</p>}
    </div>
    <div className="absolute top-0 right-0 -mt-8 -mr-8 h-24 w-24 rounded-full bg-white/10 blur-2xl"></div>
  </div>
);

const ActivityChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="flex items-end justify-between space-x-1.5 sm:space-x-2 md:space-x-3 h-32 sm:h-40 md:h-48">
      {data.map((item, index) => (
        <div key={index} className="flex-1 flex flex-col items-center group h-full justify-end">
          <div className="relative w-full h-full flex items-end">
            <div
              className="w-full bg-gradient-to-t from-indigo-600 via-indigo-500 to-indigo-400 rounded-t-lg sm:rounded-t-xl transition-all duration-300 hover:from-indigo-700 hover:via-indigo-600 hover:to-indigo-500 shadow-md hover:shadow-lg cursor-pointer min-h-6"
              style={{
                height: `${Math.max((item.value / maxValue) * 100, 5)}%`,
              }}
            >
              <div className="absolute -top-6 sm:-top-7 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                <div className="bg-gray-900 text-white px-2 py-0.5 rounded-md text-xs font-bold shadow-lg whitespace-nowrap">
                  {item.value}
                </div>
              </div>
            </div>
          </div>
          <span className="text-2xs sm:text-xs font-bold text-gray-700 mt-2 group-hover:text-indigo-600 transition-colors text-center leading-tight">{item.label}</span>
        </div>
      ))}
    </div>
  );
};

const RecentActivity = ({ activities }) => (
  <div className="space-y-1.5 sm:space-y-2">
    {activities.slice(0, 4).map((activity, index) => (
      <div
        key={index}
        className="flex items-center justify-between p-2 sm:p-2.5 bg-gray-50 rounded-lg border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all duration-200 gap-2"
      >
        <div className="flex items-center flex-1 min-w-0">
          <div className={`p-1.5 rounded-lg ${activity.color} flex-shrink-0`}>
            <activity.icon className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-white" />
          </div>
          <div className="flex-1 min-w-0 ml-2">
            <p className="text-xs sm:text-sm font-semibold text-gray-800 truncate">{activity.user}</p>
            <p className="text-2xs sm:text-xs text-gray-500 truncate">{activity.action}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <span className={`px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full text-2xs sm:text-xs font-medium whitespace-nowrap ${activity.statusColor}`}>
            {activity.status}
          </span>
        </div>
      </div>
    ))}
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    users: {},
    equipment: {
      total_equipment: 0,
      total_equipment_types: 0,
      total_quantity: 0,
      loan_quantity: 0,
      disbursement_quantity: 0,
      available_quantity: 0,
      available_loan_quantity: 0,
      available_disbursement_quantity: 0,
      borrowed_quantity: 0,
      maintenance_quantity: 0,
      damaged_quantity: 0
    },
    borrowings: {},
    disbursements: {},
    recentActivities: [],
    weeklyStats: []
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchDashboardData();

    // เชื่อมต่อ SSE สำหรับ real-time updates
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

    if (!token) {
      console.warn('⚠️ No token found, skipping SSE connection');
      return;
    }

    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    let eventSource = null;
    let reconnectAttempts = 0;
    let reconnectTimer = null;
    const MAX_RECONNECT_ATTEMPTS = 5;
    const RECONNECT_DELAY = 5000;

    const connectSSE = () => {
      try {
        // ปิด connection เดิมก่อน (ถ้ามี)
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }

        // ถ้าเกินจำนวนครั้งที่กำหนด ให้หยุด
        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
          return;
        }

        // SSE ไม่รองรับ custom headers ต้องส่ง token ผ่าน query string
        eventSource = new EventSource(`${API_URL}/api/admin/dashboard/stream?token=${token}`, {
          withCredentials: false
        });

        eventSource.onopen = () => {
          reconnectAttempts = 0; // Reset counter on successful connection
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type === 'connected') {
              // Connection acknowledged
            } else if (data.type === 'stats-update') {
              // อัพเดต stats ทันทีเมื่อได้รับข้อมูลใหม่
              setStats(prevStats => ({
                ...prevStats,
                users: data.data.users || prevStats.users,
                equipment: data.data.equipment || prevStats.equipment,
                borrowings: data.data.borrowings || prevStats.borrowings,
                disbursements: data.data.disbursements || prevStats.disbursements
              }));
              setLastUpdated(new Date());
            }
          } catch (error) {
            // Silent error handling
          }
        };

        eventSource.onerror = (error) => {
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }

          // Clear existing timer
          if (reconnectTimer) {
            clearTimeout(reconnectTimer);
          }

          // Increment attempts and retry
          reconnectAttempts++;
          
          if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            const delay = RECONNECT_DELAY * reconnectAttempts; // Exponential backoff
            reconnectTimer = setTimeout(() => {
              connectSSE();
            }, delay);
          } else {
            console.error('❌ Dashboard SSE connection failed permanently. Please refresh the page.');
          }
        };
      } catch (error) {
        console.error('Error creating Dashboard EventSource:', error);
      }
    };

    connectSSE();

    // Cleanup
    return () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await getDashboardStats();

      if (response && response.success && response.data) {
        // Map only the correct structure for stats
        setStats(prev => ({
          ...prev,
          ...response.data,
          equipment: response.data.equipment || prev.equipment,
          users: response.data.users || prev.users,
          borrowings: response.data.borrowings || prev.borrowings,
          disbursements: response.data.disbursements || prev.disbursements
        }));
        setLastUpdated(new Date());
      } else {
        console.warn('⚠️ Invalid response format:', response);
        toast.warning('ไม่สามารถโหลดข้อมูลได้');
      }
    } catch (error) {
      console.error('❌ Error fetching dashboard data:', error);
      toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    toast.dismiss(); // Dismiss all previous toasts
    toast.info('กำลังรีเฟรชข้อมูล...');
    fetchDashboardData();
  };

  const getLastUpdatedText = () => {
    if (!lastUpdated) return 'กำลังโหลด...';

    const now = new Date();
    const diffMs = now - lastUpdated;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffMs / 60000);

    if (diffSecs < 60) return `อัพเดตเมื่อ ${diffSecs} วินาทีที่แล้ว`;
    if (diffMins < 60) return `อัพเดตเมื่อ ${diffMins} นาทีที่แล้ว`;
    return `อัพเดตเมื่อ ${lastUpdated.toLocaleTimeString('th-TH')}`;
  };

  // แปลง weeklyStats ให้เป็นรูปแบบที่ใช้แสดงผล
  const getWeeklyChartData = () => {
    const daysOfWeek = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
    const today = new Date();
    const last7Days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dayName = daysOfWeek[date.getDay()];
      const dateStr = getLocalDateString(date);

      const statForDay = stats.weeklyStats.find(s => s.date === dateStr);
      last7Days.push({
        label: dayName,
        value: statForDay ? statForDay.count : 0
      });
    }

    return last7Days;
  };

  // แปลง recentActivities ให้เป็นรูปแบบที่ใช้แสดงผล
  const getFormattedActivities = () => {
    return stats.recentActivities.map(activity => {
      const transactionTypeMap = {
        'borrow': 'ยืม',
        'disbursement': 'เบิก',
        'return': 'คืน'
      };

      const statusColorMap = {
        'pending': 'bg-yellow-100 text-yellow-800',
        'approved': 'bg-blue-100 text-blue-800',
        'active': 'bg-green-100 text-green-800',
        'returned': 'bg-blue-100 text-blue-800',
        'completed': 'bg-green-100 text-green-800',
        'rejected': 'bg-red-100 text-red-800',
        'overdue': 'bg-red-100 text-red-800'
      };

      const iconMap = {
        'borrow': FiBox,
        'disbursement': FiPackage,
        'return': FiCheckCircle
      };

      const colorMap = {
        'borrow': 'bg-gradient-to-br from-blue-500 to-blue-600',
        'disbursement': 'bg-gradient-to-br from-green-500 to-green-600',
        'return': 'bg-gradient-to-br from-purple-500 to-purple-600'
      };

      const statusMap = {
        'pending': 'รออนุมัติ',
        'approved': 'อนุมัติ',
        'active': 'กำลังยืม',
        'returned': 'คืนแล้ว',
        'completed': 'สำเร็จ',
        'rejected': 'ไม่อนุมัติ',
        'overdue': 'เกินกำหนด'
      };

      const timeAgo = (date) => {
        const now = new Date();
        const past = new Date(date);
        const diffMs = now - past;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 60) return `${diffMins} นาทีที่แล้ว`;
        if (diffHours < 24) return `${diffHours} ชั่วโมงที่แล้ว`;
        return `${diffDays} วันที่แล้ว`;
      };

      return {
        user: `${activity.first_name || ''} ${activity.last_name || ''}`.trim() || 'ไม่ระบุชื่อ',
        action: `${transactionTypeMap[activity.transaction_type] || activity.transaction_type} ${activity.equipment_name || 'อุปกรณ์'}${activity.quantity > 1 ? ` (${activity.quantity} ${activity.unit || 'ชิ้น'})` : ''}`,
        status: statusMap[activity.status] || activity.status,
        statusColor: statusColorMap[activity.status] || 'bg-gray-100 text-gray-800',
        time: timeAgo(activity.created_at),
        icon: iconMap[activity.transaction_type] || FiActivity,
        color: colorMap[activity.transaction_type] || 'bg-gradient-to-br from-gray-500 to-gray-600'
      };
    });
  };

  if (loading) {
    return <Loading />;
  }

  const weeklyData = getWeeklyChartData();
  const recentActivities = getFormattedActivities();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-2 sm:p-4 md:p-6 animate-fadeIn">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes fadeInUp {
          from { 
            opacity: 0;
            transform: translateY(20px);
          }
          to { 
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-in;
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.6s ease-out forwards;
          opacity: 0;
        }
        .header-decoration {
          position: relative;
          z-index: 0;
          overflow: visible;
        }
        .header-decoration::before {
          content: '';
          position: absolute;
          top: -4rem;
          right: -4rem;
          width: 16rem;
          height: 16rem;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.1);
          filter: blur(3rem);
          pointer-events: none;
          z-index: -1;
        }
        .header-decoration::after {
          content: '';
          position: absolute;
          bottom: -4rem;
          left: -4rem;
          width: 20rem;
          height: 20rem;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.1);
          filter: blur(2rem);
          pointer-events: none;
          z-index: -1;
        }
      `}</style>

      <div className="max-w-7xl mx-auto space-y-3 sm:space-y-4 md:space-y-5">
        {/* Enhanced Header */}
        <div className="header-decoration relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-lg sm:rounded-xl md:rounded-2xl shadow-lg sm:shadow-xl p-3 sm:p-4 md:p-6 text-white">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1 sm:mb-2">
                <h1 className="text-lg sm:text-xl md:text-2xl font-bold truncate">
                  แดชบอร์ดผู้ดูแลระบบ ✨
                </h1>
                {/* Mobile refresh button - ปุ่มรีเฟรชสำหรับมือถือ */}
                <button
                  onClick={handleRefresh}
                  disabled={loading}
                  className="lg:hidden p-1.5 bg-white/20 backdrop-blur-md text-white rounded-lg hover:bg-white/30 shadow-md transition-all disabled:opacity-50 flex-shrink-0"
                >
                  <FiRefreshCw className={`h-4 w-4 transition-transform duration-500 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <p className="text-indigo-100 text-2xs sm:text-xs lg:text-sm font-medium flex flex-wrap items-center gap-1 sm:gap-2">
                <FiCalendar className="w-3 h-3" />
                {currentTime.toLocaleDateString('th-TH', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric'
                })}
                <span className="mx-1">•</span>
                <FiClock className="w-3 h-3" />
                {currentTime.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
              </p>
              {/* ซ่อนข้อความอัพเดตทั้งมือถือและคอม แต่ยังทำงานอยู่ */}
              <p className="hidden text-indigo-200 text-2xs sm:text-xs font-medium mt-0.5 items-center gap-1">
                <FiRefreshCw className="w-2.5 h-2.5" />
                {getLastUpdatedText()}
              </p>
            </div>
            {/* Desktop refresh button - ปุ่มรีเฟรชสำหรับเดสก์ท็อป */}
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="hidden lg:flex px-3 py-1.5 bg-white/20 backdrop-blur-md text-white rounded-lg hover:bg-white/30 items-center gap-1 shadow-md text-xs font-semibold transition-all disabled:opacity-50 flex-shrink-0 w-fit"
            >
              <FiRefreshCw className={`h-3 w-3 transition-transform duration-500 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'โหลด...' : 'รีเฟรช'}</span>
            </button>
          </div>
        </div>

        {/* สถิติภาพรวม */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
          <StatCard
            title="ผู้ใช้งาน"
            value={stats.users.total_users || 0}
            icon={FiUsers}
            gradient="bg-gradient-to-br from-blue-500 to-blue-700"
            subtitle={`Admin: ${stats.users.total_admins || 0} | User: ${stats.users.total_regular_users || 0}`}
            delay={0}
          />
          <StatCard
            title="จำนวนอุปกรณ์"
            value={(stats.equipment.loan_quantity || 0) + (stats.equipment.disbursement_quantity || 0)}
            icon={FiPackage}
            gradient="bg-gradient-to-br from-indigo-500 to-indigo-700"
            subtitle={`ยืม: ${(stats.equipment.loan_quantity || 0)} | เบิก: ${(stats.equipment.disbursement_quantity || 0)}`}
            delay={100}
          />
          <StatCard
            title="พร้อมใช้งาน"
            value={(stats.equipment.available_loan_quantity || 0) + (stats.equipment.available_disbursement_quantity || 0)}
            icon={FiCheckCircle}
            gradient="bg-gradient-to-br from-teal-500 to-teal-700"
            subtitle={`ยืม: ${(stats.equipment.available_loan_quantity || 0)} | เบิก: ${(stats.equipment.available_disbursement_quantity || 0)}`}
            delay={200}
          />
          <StatCard
            title="เกินกำหนด"
            value={stats.borrowings.overdue_borrowings || 0}
            icon={FiAlertCircle}
            gradient="bg-gradient-to-br from-red-500 to-red-700"
            subtitle="ต้องติดตาม"
            delay={300}
          />
        </div>

        {/* สถิติการใช้งาน */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
          <StatCard
            title="ถูกยืม"
            value={stats.equipment.borrowed_quantity || 0}
            icon={FiBox}
            gradient="bg-gradient-to-br from-purple-500 to-purple-700"
            subtitle="ชิ้น"
            delay={0}
          />
          <StatCard
            title="รายการยืม"
            value={stats.borrowings.active_borrowings || 0}
            icon={FiActivity}
            gradient="bg-gradient-to-br from-blue-500 to-blue-700"
            subtitle={`คืนแล้ว: ${stats.borrowings.returned_borrowings || 0}`}
            delay={100}
          />
          <StatCard
            title="การเบิกทั้งหมด"
            value={stats.disbursements.total_disbursements || 0}
            icon={FiShoppingBag}
            gradient="bg-gradient-to-br from-green-500 to-green-700"
            subtitle={`รออนุมัติ: ${stats.disbursements.pending_disbursements || 0}`}
            delay={200}
          />
          <StatCard
            title="รายการทั้งหมด"
            value={(stats.borrowings.total_borrowings || 0) + (stats.disbursements.total_disbursements || 0)}
            icon={FiActivity}
            gradient="bg-gradient-to-br from-pink-500 to-pink-700"
            subtitle="ยืม + เบิก"
            delay={300}
          />
        </div>

        {/* Activity Chart Full Width */}
        <div className="bg-white rounded-lg sm:rounded-xl md:rounded-2xl shadow-md sm:shadow-lg md:shadow-xl p-3 sm:p-4 md:p-6 border border-gray-100 hover:shadow-lg sm:hover:shadow-xl transition-shadow duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 sm:mb-4 gap-2 sm:gap-3">
            <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-800 flex items-center">
              <div className="p-1.5 sm:p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg mr-2">
                <FiBarChart className="text-white w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
              </div>
              <span className="truncate">กิจกรรมรายสัปดาห์</span>
            </h3>
            <div className="flex gap-2 sm:gap-4">
              <div className="flex items-center gap-1 sm:gap-2">
                <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                <span className="text-2xs sm:text-xs text-gray-600 font-medium">จำนวนรายการ</span>
              </div>
            </div>
          </div>
          <ActivityChart data={weeklyData} />
          <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 p-2 sm:p-3 rounded-lg sm:rounded-xl">
              <p className="text-2xs sm:text-xs text-gray-600 font-semibold">รวมทั้งหมด</p>
              <p className="text-lg sm:text-xl font-bold text-indigo-600 mt-1">
                {weeklyData.length > 0
                  ? weeklyData.reduce((sum, d) => sum + d.value, 0)
                  : '0'}
              </p>
              <p className="text-2xs text-gray-500 mt-0.5">7 วันที่ผ่านมา</p>
            </div>
            <div className="bg-gradient-to-br from-orange-50 to-orange-50 p-2 sm:p-3 rounded-lg sm:rounded-xl">
              <p className="text-2xs sm:text-xs text-gray-600 font-semibold">สูงสุด</p>
              <p className="text-lg sm:text-xl font-bold text-orange-600 mt-1">
                {weeklyData.length > 0
                  ? Math.max(...weeklyData.map(d => d.value))
                  : '0'}
              </p>
              <p className="text-2xs text-gray-500 mt-0.5">วันสูงสุด</p>
            </div>
          </div>
        </div>

        {/* Recent Activities */}
        <div className="bg-white rounded-lg sm:rounded-xl md:rounded-2xl shadow-md sm:shadow-lg md:shadow-xl p-3 sm:p-4 md:p-6 border border-gray-100 hover:shadow-lg sm:hover:shadow-xl transition-shadow duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 sm:mb-4 gap-2 sm:gap-3">
            <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-800 flex items-center">
              <div className="p-1.5 sm:p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg mr-2">
                <FiActivity className="text-white w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
              </div>
              <span className="truncate">กิจกรรมล่าสุด</span>
            </h3>
            <button
              onClick={() => navigate('/admin/borrowing')}
              className="flex items-center text-indigo-600 hover:text-indigo-700 font-semibold text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1.5 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-all whitespace-nowrap"
            >
              <FiEye className="mr-1 w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ดูทั้งหมด
            </button>
          </div>
          {recentActivities.length > 0 ? (
            <RecentActivity activities={recentActivities} />
          ) : (
            <div className="text-center py-8">
              <div className="inline-flex p-4 bg-gray-100 rounded-full mb-3">
                <FiActivity className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-gray-500 font-medium text-sm">ยังไม่มีกิจกรรม</p>
              <p className="text-gray-400 text-2xs mt-1">กิจกรรมการยืม-คืนจะแสดงที่นี่</p>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <button
            onClick={() => navigate('/admin/borrowing')}
            className="relative overflow-hidden bg-gradient-to-br from-purple-500 to-purple-700 text-white rounded-lg sm:rounded-xl shadow-md sm:shadow-lg p-3 sm:p-4 hover:shadow-lg sm:hover:shadow-xl transition-all duration-300 group"
          >
            <div className="relative z-10 flex flex-col">
              <div className="p-1.5 sm:p-2 bg-white/20 rounded-lg sm:rounded-lg inline-flex mb-2 group-hover:bg-white/30 transition-all w-fit">
                <FiBox className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="text-xs sm:text-sm font-bold mb-0.5 leading-tight text-left">ยืม-คืน</div>
              <div className="text-2xs text-purple-100 font-medium text-left leading-tight">จัดการรายการ</div>
            </div>
            <div className="absolute top-0 right-0 -mt-6 -mr-6 h-20 w-20 rounded-full bg-white/10 blur-xl"></div>
          </button>

          <button
            onClick={() => navigate('/admin/disbursement')}
            className="relative overflow-hidden bg-gradient-to-br from-green-500 to-green-700 text-white rounded-lg sm:rounded-xl shadow-md sm:shadow-lg p-3 sm:p-4 hover:shadow-lg sm:hover:shadow-xl transition-all duration-300 group"
          >
            <div className="relative z-10 flex flex-col">
              <div className="p-1.5 sm:p-2 bg-white/20 rounded-lg sm:rounded-lg inline-flex mb-2 group-hover:bg-white/30 transition-all w-fit">
                <FiShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="text-xs sm:text-sm font-bold mb-0.5 leading-tight text-left">การเบิก</div>
              <div className="text-2xs text-green-100 font-medium text-left leading-tight">อนุมัติการเบิก</div>
            </div>
            <div className="absolute top-0 right-0 -mt-6 -mr-6 h-20 w-20 rounded-full bg-white/10 blur-xl"></div>
          </button>

          <button
            onClick={() => navigate('/admin/inventory')}
            className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-blue-700 text-white rounded-lg sm:rounded-xl shadow-md sm:shadow-lg p-3 sm:p-4 hover:shadow-lg sm:hover:shadow-xl transition-all duration-300 group"
          >
            <div className="relative z-10 flex flex-col">
              <div className="p-1.5 sm:p-2 bg-white/20 rounded-lg sm:rounded-lg inline-flex mb-2 group-hover:bg-white/30 transition-all w-fit">
                <FiPackage className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="text-xs sm:text-sm font-bold mb-0.5 leading-tight text-left">คลังสินค้า</div>
              <div className="text-2xs text-blue-100 font-medium text-left leading-tight">จัดการอุปกรณ์</div>
            </div>
            <div className="absolute top-0 right-0 -mt-6 -mr-6 h-20 w-20 rounded-full bg-white/10 blur-xl"></div>
          </button>

          <button
            onClick={() => navigate('/admin/users')}
            className="relative overflow-hidden bg-gradient-to-br from-orange-500 to-orange-700 text-white rounded-lg sm:rounded-xl shadow-md sm:shadow-lg p-3 sm:p-4 hover:shadow-lg sm:hover:shadow-xl transition-all duration-300 group"
          >
            <div className="relative z-10 flex flex-col">
              <div className="p-1.5 sm:p-2 bg-white/20 rounded-lg sm:rounded-lg inline-flex mb-2 group-hover:bg-white/30 transition-all w-fit">
                <FiUsers className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="text-xs sm:text-sm font-bold mb-0.5 leading-tight text-left">ผู้ใช้งาน</div>
              <div className="text-2xs text-orange-100 font-medium text-left leading-tight">จัดการผู้ใช้</div>
            </div>
            <div className="absolute top-0 right-0 -mt-6 -mr-6 h-20 w-20 rounded-full bg-white/10 blur-xl"></div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
