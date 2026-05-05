import React, { useState, useEffect } from 'react';
import { 
  FiUsers, FiUser, FiSearch, FiEdit3, FiTrash2, FiPlus,
  FiMail, FiPhone, FiMapPin, FiCalendar, FiActivity, FiRefreshCw,
  FiEye, FiShield, FiClock, FiCheckCircle, FiXCircle, FiFilter, FiPause, FiPlay, FiAlertCircle, FiX
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import adminService from '../../api/adminService';
import UserFormModal from './UserFormModal';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [memberTypeFilter, setMemberTypeFilter] = useState('all'); // เพิ่ม filter สำหรับ member type
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  
  // States สำหรับ Confirmation Modals
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showUpdateConfirmModal, setShowUpdateConfirmModal] = useState(false);
  const [pendingSuspendUser, setPendingSuspendUser] = useState(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState(null);
  const [pendingActivateUser, setPendingActivateUser] = useState(null);
  const [pendingUpdateData, setPendingUpdateData] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  // Sync selectedUser กับ users state เมื่อ users เปลี่ยน
  useEffect(() => {
    if (selectedUser && users.length > 0) {
      const updatedUser = users.find(u => u.user_id === selectedUser.user_id);
      if (updatedUser && JSON.stringify(updatedUser) !== JSON.stringify(selectedUser)) {
        setSelectedUser(updatedUser);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await adminService.getAllUsers();
      if (response.success) {
        // กรองเฉพาะ user (ไม่รวม admin) เพื่อความแน่ใจ
        const usersOnly = response.data.filter(user => user.role === 'user');
        setUsers(usersOnly);
      } else {
        toast.error('ไม่สามารถโหลดข้อมูลผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error(error.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (userData) => {
    try {
      setActionLoading(true);
      const response = await adminService.createUser(userData);
      if (response.success) {
        toast.success('เพิ่มผู้ใช้สำเร็จ');
        setShowEditModal(false);
        fetchUsers(); // โหลดข้อมูลใหม่
      } else {
        toast.error(response.message || 'ไม่สามารถเพิ่มผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error creating user:', error);
      toast.error(error.message || 'เกิดข้อผิดพลาดในการเพิ่มผู้ใช้');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateUser = async (userData) => {
    // เก็บข้อมูลไว้และแสดง confirmation modal
    setPendingUpdateData(userData);
    setShowUpdateConfirmModal(true);
  };

  const confirmUpdate = async () => {
    try {
      setActionLoading(true);
      setShowUpdateConfirmModal(false);
      
      const response = await adminService.updateUser(editingUser.user_id, pendingUpdateData);
      if (response.success) {
        toast.success('แก้ไขข้อมูลผู้ใช้สำเร็จ');
        setShowEditModal(false);
        setEditingUser(null);
        setPendingUpdateData(null);
        fetchUsers(); // useEffect จะ sync selectedUser อัตโนมัติ
      } else {
        toast.error(response.message || 'ไม่สามารถแก้ไขข้อมูลผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error(error.message || 'เกิดข้อผิดพลาดในการแก้ไขข้อมูล');
    } finally {
      setActionLoading(false);
    }
  };

  const cancelUpdate = () => {
    setShowUpdateConfirmModal(false);
    setPendingUpdateData(null);
  };

  const handleSuspendUser = (user) => {
    setPendingSuspendUser(user);
    setShowSuspendModal(true);
  };

  const confirmSuspend = async () => {
    try {
      setActionLoading(true);
      setShowSuspendModal(false);
      
      const response = await adminService.suspendUser(pendingSuspendUser.user_id, 'ระงับโดยผู้ดูแลระบบ');
      if (response.success) {
        toast.success('ระงับผู้ใช้สำเร็จ');
        setPendingSuspendUser(null);
        fetchUsers(); // useEffect จะ sync selectedUser อัตโนมัติ
      } else {
        toast.error(response.message || 'ไม่สามารถระงับผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error suspending user:', error);
      toast.error(error.message || 'เกิดข้อผิดพลาดในการระงับผู้ใช้');
    } finally {
      setActionLoading(false);
    }
  };

  const cancelSuspend = () => {
    setShowSuspendModal(false);
    setPendingSuspendUser(null);
  };

  // (ลบฟังก์ชันนี้ออก เพราะมีเวอร์ชันใหม่ด้านล่าง)

  const confirmActivate = async () => {
    try {
      setActionLoading(true);
      setShowActivateModal(false);
      
      const response = await adminService.activateUser(pendingActivateUser.user_id);
      if (response.success) {
        toast.success('เปิดใช้งานผู้ใช้สำเร็จ');
        setPendingActivateUser(null);
        fetchUsers(); // useEffect จะ sync selectedUser อัตโนมัติ
      } else {
        toast.error(response.message || 'ไม่สามารถเปิดใช้งานผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error activating user:', error);
      toast.error(error.message || 'เกิดข้อผิดพลาดในการเปิดใช้งานผู้ใช้');
    } finally {
      setActionLoading(false);
    }
  };

  const cancelActivate = () => {
    setShowActivateModal(false);
    setPendingActivateUser(null);
  };

  const handleDeleteUser = (user) => {
    setPendingDeleteUser(user);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    try {
      setActionLoading(true);
      setShowDeleteModal(false);
      
      const response = await adminService.deleteUser(pendingDeleteUser.user_id);
      if (response.success) {
        toast.success(response.message || 'ลบผู้ใช้สำเร็จ');
        setPendingDeleteUser(null);
        fetchUsers();
        // ปิด detail modal ถ้าเปิดอยู่
        if (selectedUser?.user_id === pendingDeleteUser.user_id) {
          setSelectedUser(null);
          setShowUserModal(false);
        }
      } else {
        toast.error(response.message || 'ไม่สามารถลบผู้ใช้ได้');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      const errorMessage = error.response?.data?.message || error.message || 'เกิดข้อผิดพลาดในการลบผู้ใช้';
      toast.error(errorMessage);
    } finally {
      setActionLoading(false);
    }
  };

  const cancelDelete = () => {
    setShowDeleteModal(false);
    setPendingDeleteUser(null);
  };

  // ปรับให้ปิดใช้งานต้องยืนยันก่อน (modal)
  const handleToggleStatus = (user) => {
    if (user.status === 'active') {
      // ถ้าจะปิดใช้งาน ให้ใช้ modal เดิมของ suspend
      handleSuspendUser(user);
    } else {
      // ถ้าจะเปิดใช้งาน ให้เรียก API ทันที
      handleActivateUser(user);
    }
  };

  // ฟังก์ชันเปิดใช้งานใหม่ (activate)
  const handleActivateUser = async (user) => {
    try {
      setActionLoading(true);
      const response = await adminService.toggleUserStatus(user.user_id);
      if (response.success) {
        toast.success(response.message);
        fetchUsers();
      } else {
        toast.error(response.message || 'ไม่สามารถเปลี่ยนสถานะได้');
      }
    } catch (error) {
      console.error('Error toggling user status:', error);
      const errorMessage = error.response?.data?.message || error.message || 'เกิดข้อผิดพลาดในการเปลี่ยนสถานะ';
      toast.error(errorMessage);
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditClick = (user) => {
    setEditingUser(user);
    setShowEditModal(true);
  };

  const handleAddClick = () => {
    setEditingUser(null);
    setShowEditModal(true);
  };

  const getFilteredUsers = () => {
    let filtered = users;
    
    // กรองตาม member type
    if (memberTypeFilter !== 'all') {
      filtered = filtered.filter(user => user.member_type === memberTypeFilter);
    }
    
    // กรองตามคำค้นหา
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(user => 
        (user.first_name && user.first_name.toLowerCase().includes(query)) ||
        (user.last_name && user.last_name.toLowerCase().includes(query)) ||
        (user.email && user.email.toLowerCase().includes(query)) ||
        (user.student_code && user.student_code.toLowerCase().includes(query))
      );
    }
    
    return filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  };

  const filteredUsers = getFilteredUsers();
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentUsers = filteredUsers.slice(startIndex, startIndex + itemsPerPage);

  const getStatusInfo = (status) => {
    const statusMap = {
      'active': { 
        text: 'ใช้งานได้', 
        bgColor: 'bg-green-100',
        textColor: 'text-green-800',
        icon: FiCheckCircle
      },
      'suspended': { 
        text: 'ระงับการใช้งาน', 
        bgColor: 'bg-red-100',
        textColor: 'text-red-800',
        icon: FiXCircle
      },
      'pending': { 
        text: 'รอการอนุมัติ', 
        bgColor: 'bg-yellow-100',
        textColor: 'text-yellow-800',
        icon: FiClock
      }
    };
    return statusMap[status] || statusMap['active'];
  };

  const getRoleInfo = (role) => {
    const roleMap = {
      'user': { text: 'ผู้ใช้', color: 'blue' },
      'admin': { text: 'ผู้ดูแลระบบ', color: 'indigo' }
    };
    return roleMap[role] || roleMap['user'];
  };

  const getMemberTypeInfo = (memberType) => {
    const typeMap = {
      'student': { text: 'นักศึกษา', color: 'bg-blue-100 text-blue-800', icon: FiUser },
      'teacher': { text: 'อาจารย์', color: 'bg-purple-100 text-purple-800', icon: FiShield },
      'staff': { text: 'เจ้าหน้าที่', color: 'bg-green-100 text-green-800', icon: FiShield }
    };
    return typeMap[memberType] || typeMap['student'];
  };

  const getStats = () => {
    const total = users.length;
    const active = users.filter(u => u.status === 'active').length;
    const suspended = users.filter(u => u.status === 'suspended').length;
    const students = users.filter(u => u.member_type === 'student').length;
    const teachers = users.filter(u => u.member_type === 'teacher').length;
    const staff = users.filter(u => u.member_type === 'staff').length;
    
    return { total, active, suspended, students, teachers, staff };
  };

  const stats = getStats();

  return (
    <div className="bg-gray-50 min-h-screen p-2 sm:p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-4 sm:mb-6 md:mb-8">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg sm:rounded-xl md:rounded-2xl p-3 sm:p-6 md:p-8 text-white shadow-lg sm:shadow-xl">
            {/* Desktop Layout - ปรับขนาดใหญ่ขึ้น */}
            <div className="hidden sm:flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-6">
              <div className="flex items-start gap-2 sm:gap-4 min-w-0">
                <div className="bg-white/20 backdrop-blur-sm p-2 sm:p-3.5 md:p-4 rounded-lg sm:rounded-xl md:rounded-2xl border border-white/30 flex-shrink-0">
                  <FiUsers className="w-5 h-5 sm:w-8 sm:h-8 md:w-9 md:h-9 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-lg sm:text-2xl md:text-3xl font-bold text-white truncate">จัดการผู้ใช้</h1>
                  <p className="text-blue-100 text-xs sm:text-base font-medium mt-0.5 sm:mt-2">จัดการข้อมูลผู้ใช้งานในระบบ</p>
                  <div className="flex gap-1 sm:gap-3 mt-2 sm:mt-4">
                    <span className="bg-white/10 px-2 py-1 sm:px-4 sm:py-2 rounded-full border border-white/20 flex items-center gap-1 sm:gap-2">
                      <FiUsers className="w-3 h-3 sm:w-5 sm:h-5 text-white flex-shrink-0" />
                      <span className="text-white font-semibold text-xs sm:text-base truncate">{stats.total}</span>
                    </span>
                    <span className="bg-white/10 px-2 py-1 sm:px-4 sm:py-2 rounded-full border border-white/20 flex items-center gap-1 sm:gap-2">
                      <FiCheckCircle className="w-3 h-3 sm:w-5 sm:h-5 text-green-300 flex-shrink-0" />
                      <span className="text-white font-semibold text-xs sm:text-base truncate">{stats.active}</span>
                    </span>
                    <span className="bg-white/10 px-2 py-1 sm:px-4 sm:py-2 rounded-full border border-white/20 flex items-center gap-1 sm:gap-2">
                      <FiXCircle className="w-3 h-3 sm:w-5 sm:h-5 text-red-300 flex-shrink-0" />
                      <span className="text-white font-semibold text-xs sm:text-base truncate">{stats.suspended}</span>
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                <button
                  onClick={fetchUsers}
                  disabled={loading}
                  className="bg-white/20 hover:bg-white/30 p-2 sm:p-3.5 rounded-lg sm:rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 disabled:opacity-50"
                  title="รีเฟรช"
                >
                  <FiRefreshCw className={`w-4 h-4 sm:w-6 sm:h-6 text-white ${loading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={handleAddClick}
                  className="bg-white/20 hover:bg-white/30 px-2.5 py-2 sm:px-5 sm:py-3.5 rounded-lg sm:rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
                >
                  <FiPlus className="w-4 h-4 sm:w-5 sm:h-5 text-white flex-shrink-0" />
                  <span className="text-white text-xs sm:text-base font-semibold hidden sm:inline">เพิ่มผู้ใช้</span>
                  <span className="text-white text-xs sm:text-sm font-semibold sm:hidden">เพิ่ม</span>
                </button>
              </div>
            </div>

            {/* Mobile Layout - แก้ใหม่เป็น Horizontal Scroll */}
            <div className="sm:hidden space-y-2">
              {/* Row 1: Header + Buttons */}
              <div className="overflow-x-auto mobile-scroll-x -mx-3 px-3">
                <div className="flex items-center gap-2 pb-1 min-w-max">
                  <div className="bg-white/20 backdrop-blur-sm p-2 rounded-lg border border-white/30 flex-shrink-0">
                    <FiUsers className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-shrink-0">
                    <h1 className="text-base font-bold text-white whitespace-nowrap">จัดการผู้ใช้</h1>
                    <p className="text-blue-100 text-xs whitespace-nowrap">จัดการข้อมูลผู้ใช้งานในระบบ</p>
                  </div>
                  <button
                    onClick={fetchUsers}
                    disabled={loading}
                    className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-all backdrop-blur-sm border border-white/30 disabled:opacity-50 flex-shrink-0 ml-auto"
                    title="รีเฟรช"
                  >
                    <FiRefreshCw className={`w-4 h-4 text-white ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={handleAddClick}
                    className="bg-white/20 hover:bg-white/30 px-3 py-2 rounded-lg transition-all backdrop-blur-sm border border-white/30 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
                  >
                    <FiPlus className="w-4 h-4 text-white" />
                    <span className="text-white text-xs font-semibold">เพิ่ม</span>
                  </button>
                </div>
              </div>
              
              {/* Row 2: Badges - Horizontal Scroll */}
              <div className="overflow-x-auto mobile-scroll-x -mx-3 px-3">
                <div className="flex gap-2 pb-1">
                  <span className="bg-white/10 px-3 py-1 rounded-full border border-white/20 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                    <FiUsers className="w-3 h-3 text-white" />
                    <span className="text-white font-semibold text-xs">{stats.total}</span>
                  </span>
                  <span className="bg-white/10 px-3 py-1 rounded-full border border-white/20 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                    <FiCheckCircle className="w-3 h-3 text-green-300" />
                    <span className="text-white font-semibold text-xs">{stats.active}</span>
                  </span>
                  <span className="bg-white/10 px-3 py-1 rounded-full border border-white/20 flex items-center gap-1 whitespace-nowrap flex-shrink-0">
                    <FiXCircle className="w-3 h-3 text-red-300" />
                    <span className="text-white font-semibold text-xs">{stats.suspended}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        {/* Desktop: Grid 6 columns (3 rows of 2) หรือ responsive */}
        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-4 sm:mb-6 md:mb-8">
          <div className="bg-white rounded-xl shadow-md border border-gray-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">ผู้ใช้ทั้งหมด</p>
                <p className="text-2xl md:text-3xl font-bold text-gray-900 mt-1 sm:mt-2">{stats.total}</p>
              </div>
              <div className="bg-gray-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiUsers className="w-6 h-6 sm:w-7 sm:h-7 text-gray-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md border border-gray-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">ใช้งานได้</p>
                <p className="text-2xl md:text-3xl font-bold text-green-600 mt-1 sm:mt-2">{stats.active}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiCheckCircle className="w-6 h-6 sm:w-7 sm:h-7 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md border border-gray-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">ระงับใช้งาน</p>
                <p className="text-2xl md:text-3xl font-bold text-red-600 mt-1 sm:mt-2">{stats.suspended}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiXCircle className="w-6 h-6 sm:w-7 sm:h-7 text-red-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md border border-blue-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">นักศึกษา</p>
                <p className="text-2xl md:text-3xl font-bold text-blue-600 mt-1 sm:mt-2">{stats.students}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiUser className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md border border-purple-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">อาจารย์</p>
                <p className="text-2xl md:text-3xl font-bold text-purple-600 mt-1 sm:mt-2">{stats.teachers}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiShield className="w-6 h-6 sm:w-7 sm:h-7 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md border border-green-100 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">เจ้าหน้าที่</p>
                <p className="text-2xl md:text-3xl font-bold text-green-700 mt-1 sm:mt-2">{stats.staff}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg sm:rounded-xl flex-shrink-0">
                <FiShield className="w-6 h-6 sm:w-7 sm:h-7 text-green-700" />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile: Horizontal scroll */}
        <div className="sm:hidden mb-4 overflow-x-auto mobile-scroll-x">
          <div className="flex gap-3 pb-2">
            <div className="bg-white rounded-lg shadow-md border border-gray-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">ทั้งหมด</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
                </div>
                <div className="bg-gray-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiUsers className="w-5 h-5 text-gray-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md border border-gray-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">ใช้งานได้</p>
                  <p className="text-2xl font-bold text-green-600 mt-1">{stats.active}</p>
                </div>
                <div className="bg-green-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiCheckCircle className="w-5 h-5 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md border border-gray-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">ระงับ</p>
                  <p className="text-2xl font-bold text-red-600 mt-1">{stats.suspended}</p>
                </div>
                <div className="bg-red-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiXCircle className="w-5 h-5 text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md border border-blue-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">นักศึกษา</p>
                  <p className="text-2xl font-bold text-blue-600 mt-1">{stats.students}</p>
                </div>
                <div className="bg-blue-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiUser className="w-5 h-5 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md border border-purple-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">อาจารย์</p>
                  <p className="text-2xl font-bold text-purple-600 mt-1">{stats.teachers}</p>
                </div>
                <div className="bg-purple-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiShield className="w-5 h-5 text-purple-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md border border-green-100 p-4 min-w-[160px] flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600 truncate">เจ้าหน้าที่</p>
                  <p className="text-2xl font-bold text-green-700 mt-1">{stats.staff}</p>
                </div>
                <div className="bg-green-100 p-2.5 rounded-lg flex-shrink-0">
                  <FiShield className="w-5 h-5 text-green-700" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4 sm:mb-6">
          <div className="bg-white rounded-lg sm:rounded-xl shadow-md border border-gray-100 p-3 sm:p-5">
            <div className="flex flex-col gap-3 sm:gap-4">
              {/* Member Type Filter Buttons */}
              <div className="flex flex-col gap-2">
                <span className="text-xs sm:text-sm font-medium text-gray-700">ประเภท:</span>
                <div className="overflow-x-auto mobile-scroll-x -mx-3 px-3 sm:mx-0 sm:px-0">
                  <div className="flex items-center gap-2 pb-1 sm:pb-0 sm:flex-wrap">
                    <button
                      onClick={() => setMemberTypeFilter('all')}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm rounded-lg font-medium transition-all whitespace-nowrap flex-shrink-0 ${
                        memberTypeFilter === 'all'
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      ทั้งหมด ({stats.total})
                    </button>
                    <button
                      onClick={() => setMemberTypeFilter('student')}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                        memberTypeFilter === 'student'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                      }`}
                    >
                      <FiUser className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      นักศึกษา ({stats.students})
                    </button>
                    <button
                      onClick={() => setMemberTypeFilter('teacher')}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                        memberTypeFilter === 'teacher'
                          ? 'bg-purple-600 text-white shadow-md'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                      }`}
                    >
                      <FiShield className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      อาจารย์ ({stats.teachers})
                    </button>
                    <button
                      onClick={() => setMemberTypeFilter('staff')}
                      className={`px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                        memberTypeFilter === 'staff'
                          ? 'bg-green-600 text-white shadow-md'
                          : 'bg-green-50 text-green-700 hover:bg-green-100'
                      }`}
                    >
                      <FiShield className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      เจ้าหน้าที่ ({stats.staff})
                    </button>
                  </div>
                </div>
              </div>
              
              {/* Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <div className="relative flex-1 min-w-0">
                  <FiSearch className="absolute left-2.5 sm:left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อ, อีเมล, รหัสนักศึกษา..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 sm:pl-12 pr-3 sm:pr-4 py-2 sm:py-3 text-sm sm:text-base border border-gray-300 rounded-lg sm:rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full"
                  />
                </div>
                <div className="text-2xs sm:text-sm text-gray-600 whitespace-nowrap">
                  {currentUsers.length} / {filteredUsers.length}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Users List */}
        <div className="bg-white rounded-lg sm:rounded-xl shadow-md border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="p-8 sm:p-12 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
              <p className="mt-2 text-gray-600 text-sm">กำลังโหลด...</p>
            </div>
          ) : currentUsers.length === 0 ? (
            <div className="p-8 sm:p-12 text-center">
              <FiUsers className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">ไม่พบข้อมูล</p>
            </div>
          ) : (
            <div className="space-y-0">
              {currentUsers.map((user) => {
                const statusInfo = getStatusInfo(user.status);
                const roleInfo = getRoleInfo(user.role);
                const memberTypeInfo = getMemberTypeInfo(user.member_type);
                const StatusIcon = statusInfo.icon;
                const MemberTypeIcon = memberTypeInfo.icon;
                
                return (
                  <div key={user.user_id} className="border-b border-gray-100 last:border-b-0 p-2.5 sm:p-5 md:p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex flex-col gap-2.5 sm:gap-4">
                      {/* User info row */}
                      <div className="flex items-start gap-2.5 sm:gap-4">
                        <div className="relative flex-shrink-0">
                          <div 
                            className="bg-gradient-to-br from-blue-100 to-indigo-100 w-10 h-10 sm:w-16 sm:h-16 rounded-lg sm:rounded-2xl flex items-center justify-center overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all"
                            onClick={() => {
                              if (user.profile_image) {
                                setSelectedImage({
                                  url: `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${user.profile_image}`,
                                  name: `${user.first_name} ${user.last_name}`
                                });
                                setShowImageModal(true);
                              }
                            }}
                          >
                            {user.profile_image ? (
                              <img 
                                src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${user.profile_image}`}
                                alt={`${user.first_name} ${user.last_name}`}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                  if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
                                }}
                              />
                            ) : null}
                            <div style={{ display: user.profile_image ? 'none' : 'flex' }} className="w-full h-full items-center justify-center">
                              <FiUser className="w-5 h-5 sm:w-8 sm:h-8 text-blue-600" />
                            </div>
                          </div>
                          {user.status === 'active' && (
                            <div className="absolute -top-0.5 -right-0.5 w-3 h-3 sm:w-5 sm:h-5 bg-green-500 rounded-full border-2 border-white"></div>
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-xl font-semibold text-gray-900 truncate">{user.first_name} {user.last_name}</h3>
                              <p className="text-2xs sm:text-sm text-gray-500 truncate mt-0.5">{user.email}</p>
                              {user.student_code && (
                                <p className="text-2xs sm:text-xs text-indigo-600 font-medium mt-0.5">รหัส: {user.student_code}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1 sm:gap-2 mt-1.5 sm:mt-2">
                            <span className={`inline-flex items-center px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-full text-2xs sm:text-sm font-medium ${statusInfo.bgColor} ${statusInfo.textColor}`}>
                              <StatusIcon className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-1 flex-shrink-0" />
                              <span className="truncate">{statusInfo.text}</span>
                            </span>
                            <span className={`inline-flex items-center px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-full text-2xs sm:text-sm font-medium ${memberTypeInfo.color}`}>
                              <MemberTypeIcon className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-1 flex-shrink-0" />
                              <span className="truncate">{memberTypeInfo.text}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Details - Desktop: flex row */}
                      <div className="hidden sm:flex items-center gap-4 sm:gap-6 text-xs sm:text-sm text-gray-600 bg-gray-50 rounded-lg sm:rounded-xl p-2 sm:p-4">
                        <div className="flex items-center gap-1 sm:gap-2">
                          <span className="font-medium text-gray-700">เครดิต:</span>
                          <span className="font-semibold text-indigo-600">{user.credit || 0}</span>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <span className="font-medium text-gray-700">กำลังยืม:</span>
                          <span className="font-semibold text-blue-600">{user.active_items || 0}</span>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <span className="font-medium text-gray-700">ยืมทั้งหมด:</span>
                          <span className="font-semibold text-gray-800">{user.total_items || 0}</span>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <span className="font-medium text-gray-700">เบิก - จ่าย:</span>
                          <span className="font-semibold text-purple-600">{user.disbursement_items || 0}</span>
                        </div>
                        {user.overdue_items > 0 && (
                          <div className="flex items-center gap-1 sm:gap-2 text-red-600">
                            <span className="font-medium">เกินกำหนด:</span>
                            <span className="font-bold">{user.overdue_items}</span>
                          </div>
                        )}
                      </div>

                      {/* Details - Mobile: horizontal scroll */}
                      <div className="sm:hidden overflow-x-auto mobile-scroll-x -mx-2">
                        <div className="flex items-center gap-3 text-2xs text-gray-600 bg-gray-50 rounded-lg p-2 px-3 min-w-max">
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <span className="font-medium text-gray-700">เครดิต:</span>
                            <span className="font-semibold text-indigo-600">{user.credit || 0}</span>
                          </div>
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <span className="font-medium text-gray-700">กำลังยืม:</span>
                            <span className="font-semibold text-blue-600">{user.active_items || 0}</span>
                          </div>
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <span className="font-medium text-gray-700">ยืมทั้งหมด:</span>
                            <span className="font-semibold text-gray-800">{user.total_items || 0}</span>
                          </div>
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <span className="font-medium text-gray-700">เบิก - จ่าย:</span>
                            <span className="font-semibold text-purple-600">{user.disbursement_items || 0}</span>
                          </div>
                          {user.overdue_items > 0 && (
                            <div className="flex items-center gap-1 text-red-600 whitespace-nowrap">
                              <span className="font-medium">เกินกำหนด:</span>
                              <span className="font-bold">{user.overdue_items}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      {/* Action buttons - Desktop */}
                      <div className="hidden sm:flex items-center gap-1.5 sm:gap-3 flex-wrap">
                        <button
                          onClick={() => setSelectedUser(user)}
                          title="ดูรายละเอียด"
                          className="px-2 py-1.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm text-blue-600 hover:bg-blue-100 rounded-lg sm:rounded-xl transition-colors flex items-center gap-0.5 sm:gap-2 flex-shrink-0"
                        >
                          <FiEye className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                          <span>ดู</span>
                        </button>
                        
                        <button
                          onClick={() => handleEditClick(user)}
                          title="แก้ไข"
                          className="px-2 py-1.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm text-gray-600 hover:bg-gray-100 rounded-lg sm:rounded-xl transition-colors flex items-center gap-0.5 sm:gap-2 flex-shrink-0"
                        >
                          <FiEdit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                          <span>แก้ไข</span>
                        </button>
                        
                        <button
                          onClick={() => handleToggleStatus(user)}
                          title={user.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                          className={`px-2 py-1.5 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl transition-colors flex items-center gap-0.5 sm:gap-2 flex-shrink-0 text-xs sm:text-sm ${
                            user.status === 'active'
                              ? 'text-orange-600 hover:bg-orange-100'
                              : 'text-green-600 hover:bg-green-100'
                          }`}
                          disabled={actionLoading}
                        >
                          {user.status === 'active' ? (
                            <>
                              <FiPause className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                              <span>ปิด</span>
                            </>
                          ) : (
                            <>
                              <FiPlay className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                              <span>เปิด</span>
                            </>
                          )}
                        </button>
                        
                        <button
                          onClick={() => handleDeleteUser(user)}
                          title="ลบ"
                          className="px-2 py-1.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm text-red-600 hover:bg-red-100 rounded-lg sm:rounded-xl transition-colors flex items-center gap-0.5 sm:gap-2 flex-shrink-0"
                        >
                          <FiTrash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                          <span>ลบ</span>
                        </button>
                      </div>

                      {/* Action buttons - Mobile (1 row) */}
                      <div className="sm:hidden grid grid-cols-4 gap-1.5">
                        <button
                          onClick={() => setSelectedUser(user)}
                          title="ดูรายละเอียด"
                          className="px-2 py-2 text-2xs text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors flex flex-col items-center gap-0.5"
                        >
                          <FiEye className="w-4 h-4 flex-shrink-0" />
                          <span>ดู</span>
                        </button>
                        
                        <button
                          onClick={() => handleEditClick(user)}
                          title="แก้ไข"
                          className="px-2 py-2 text-2xs text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors flex flex-col items-center gap-0.5"
                        >
                          <FiEdit3 className="w-4 h-4 flex-shrink-0" />
                          <span>แก้ไข</span>
                        </button>
                        
                        <button
                          onClick={() => handleToggleStatus(user)}
                          title={user.status === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                          className={`px-2 py-2 rounded-lg transition-colors flex flex-col items-center gap-0.5 text-2xs ${
                            user.status === 'active'
                              ? 'text-orange-600 bg-orange-50 hover:bg-orange-100'
                              : 'text-green-600 bg-green-50 hover:bg-green-100'
                          }`}
                          disabled={actionLoading}
                        >
                          {user.status === 'active' ? (
                            <>
                              <FiPause className="w-4 h-4 flex-shrink-0" />
                              <span>ปิด</span>
                            </>
                          ) : (
                            <>
                              <FiPlay className="w-4 h-4 flex-shrink-0" />
                              <span>เปิด</span>
                            </>
                          )}
                        </button>
                        
                        <button
                          onClick={() => handleDeleteUser(user)}
                          title="ลบ"
                          className="px-2 py-2 text-2xs text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors flex flex-col items-center gap-0.5"
                        >
                          <FiTrash2 className="w-4 h-4 flex-shrink-0" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-gray-50 px-3 sm:px-4 md:px-6 py-3 border-t border-gray-200">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-2xs sm:text-xs text-gray-700">
                  {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredUsers.length)} / {filteredUsers.length}
                </p>
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    &lt;
                  </button>
                  <span className="px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-gray-700 bg-gray-50 border border-gray-300 rounded-lg">
                    {currentPage}/{totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage >= totalPages}
                    className="px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    &gt;
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Detail Modal - สวยงามยิ่งขึ้น */}
        {selectedUser && !showEditModal && (
          <div 
            className="fixed inset-0 flex items-center justify-center z-50 p-2 sm:p-4 animate-fadeIn"
            onClick={() => setSelectedUser(null)}
          >
            <div 
              className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-[95vw] sm:max-w-2xl lg:max-w-3xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto transform transition-all"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-4 py-4 sm:px-8 sm:py-6 text-white rounded-t-2xl sm:rounded-t-3xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full -mr-32 -mt-32"></div>
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white opacity-10 rounded-full -ml-24 -mb-24"></div>
                
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div 
                      className="bg-white/20 backdrop-blur-sm p-4 rounded-2xl border-2 border-white/30 overflow-hidden cursor-pointer hover:bg-white/30 transition-all"
                      onClick={() => {
                        if (selectedUser.profile_image) {
                          setSelectedImage({
                            url: `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${selectedUser.profile_image}`,
                            name: `${selectedUser.first_name} ${selectedUser.last_name}`
                          });
                          setShowImageModal(true);
                        }
                      }}
                    >
                      {selectedUser.profile_image ? (
                        <img 
                          src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${selectedUser.profile_image}`}
                          alt={`${selectedUser.first_name} ${selectedUser.last_name}`}
                          className="w-10 h-10 object-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'block';
                          }}
                        />
                      ) : null}
                      <FiUser 
                        className="w-10 h-10 text-white" 
                        style={{ display: selectedUser.profile_image ? 'none' : 'block' }}
                      />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-white drop-shadow-lg">รายละเอียดผู้ใช้</h2>
                      <p className="text-blue-100 text-lg font-medium mt-1">{selectedUser.first_name} {selectedUser.last_name}</p>
                      <div className="flex items-center space-x-2 mt-2">
                        {(() => {
                          const statusInfo = getStatusInfo(selectedUser.status);
                          const StatusIcon = statusInfo.icon;
                          return (
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusInfo.bgColor} ${statusInfo.textColor} border-2 border-white/30`}>
                              <StatusIcon className="w-4 h-4 mr-1" />
                              {statusInfo.text}
                            </span>
                          );
                        })()}
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-white/20 text-white border-2 border-white/30`}>
                          <FiShield className="w-4 h-4 mr-1" />
                          {getRoleInfo(selectedUser.role).text}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedUser(null)}
                    className="text-white hover:bg-white/20 rounded-xl p-2 transition-all duration-300 backdrop-blur-sm border border-white/30"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              {/* Content */}
              <div className="p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {/* ข้อมูลส่วนตัว */}
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
                    <div className="flex items-center mb-4">
                      <div className="bg-blue-600 p-2 rounded-xl">
                        <FiUser className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 ml-3">ข้อมูลส่วนตัว</h3>
                    </div>
                    <div className="space-y-4">
                      <div className="bg-white rounded-xl p-4 border border-blue-100">
                        <div className="flex items-center text-gray-600 mb-1">
                          <FiUser className="w-4 h-4 mr-2 text-blue-600" />
                          <span className="text-sm font-medium">ชื่อ-นามสกุล</span>
                        </div>
                        <p className="text-gray-900 font-semibold ml-6">{selectedUser.first_name} {selectedUser.last_name}</p>
                      </div>
                      
                      {selectedUser.student_code && (
                        <div className="bg-white rounded-xl p-4 border border-blue-100">
                          <div className="flex items-center text-gray-600 mb-1">
                            <FiShield className="w-4 h-4 mr-2 text-blue-600" />
                            <span className="text-sm font-medium">รหัสนักศึกษา</span>
                          </div>
                          <p className="text-gray-900 font-semibold ml-6">{selectedUser.student_code}</p>
                        </div>
                      )}
                      
                      <div className="bg-white rounded-xl p-4 border border-blue-100">
                        <div className="flex items-center text-gray-600 mb-1">
                          <FiMail className="w-4 h-4 mr-2 text-blue-600" />
                          <span className="text-sm font-medium">อีเมล</span>
                        </div>
                        <p className="text-gray-900 font-semibold ml-6 break-all">{selectedUser.email}</p>
                      </div>
                      
                      {selectedUser.member_type && (
                        <div className="bg-white rounded-xl p-4 border border-blue-100">
                          <div className="flex items-center text-gray-600 mb-1">
                            <FiUsers className="w-4 h-4 mr-2 text-blue-600" />
                            <span className="text-sm font-medium">ประเภทสมาชิก</span>
                          </div>
                          <p className="text-gray-900 font-semibold ml-6">
                            {selectedUser.member_type === 'student' ? 'นักเรียน' : 
                             selectedUser.member_type === 'teacher' ? 'อาจารย์' : 
                             selectedUser.member_type === 'staff' ? 'เจ้าหน้าที่' : selectedUser.member_type}
                          </p>
                        </div>
                      )}
                      
                      <div className="bg-white rounded-xl p-4 border border-blue-100">
                        <div className="flex items-center text-gray-600 mb-1">
                          <FiShield className="w-4 h-4 mr-2 text-blue-600" />
                          <span className="text-sm font-medium">บทบาท</span>
                        </div>
                        <p className="text-gray-900 font-semibold ml-6">{getRoleInfo(selectedUser.role).text}</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* สถิติการใช้งาน */}
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-100">
                    <div className="flex items-center mb-4">
                      <div className="bg-purple-600 p-2 rounded-xl">
                        <FiActivity className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 ml-3">สถิติการใช้งาน</h3>
                    </div>
                    <div className="space-y-4">
                      <div className="bg-white rounded-xl p-4 border border-purple-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-gray-600">
                            <div className="bg-yellow-100 p-2 rounded-lg">
                              <svg className="w-4 h-4 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
                              </svg>
                            </div>
                            <span className="text-sm font-medium ml-2">เครดิตคงเหลือ</span>
                          </div>
                          <span className="text-xl font-bold text-yellow-600">{selectedUser.credit || 0}</span>
                        </div>
                      </div>
                      
                      <div className="bg-white rounded-xl p-4 border border-purple-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-gray-600">
                            <div className="bg-blue-100 p-2 rounded-lg">
                              <FiActivity className="w-4 h-4 text-blue-600" />
                            </div>
                            <span className="text-sm font-medium ml-2">การยืมทั้งหมด</span>
                          </div>
                          <span className="text-xl font-bold text-blue-600">
                            <span className="font-semibold">{selectedUser.total_transactions || 0}</span>
                            <span className="ml-2 text-sm text-gray-500">รายการ</span>
                            <span className="ml-3 font-semibold">{selectedUser.total_items || 0}</span>
                            <span className="ml-1 text-sm text-gray-500">ชิ้น</span>
                          </span>
                        </div>
                      </div>
                      
                      <div className="bg-white rounded-xl p-4 border border-purple-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-gray-600">
                            <div className="bg-green-100 p-2 rounded-lg">
                              <FiCheckCircle className="w-4 h-4 text-green-600" />
                            </div>
                            <span className="text-sm font-medium ml-2">กำลังยืม</span>
                          </div>
                          <span className="text-xl font-bold text-green-600">
                            <span className="font-semibold">{selectedUser.active_transactions || 0}</span>
                            <span className="ml-2 text-sm text-gray-500">รายการ</span>
                            <span className="ml-3 font-semibold">{selectedUser.active_items || 0}</span>
                            <span className="ml-1 text-sm text-gray-500">ชิ้น</span>
                          </span>
                        </div>
                      </div>
                      
                      <div className="bg-white rounded-xl p-4 border border-purple-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-gray-600">
                            <div className={`${(selectedUser.overdue_count || 0) > 0 ? 'bg-red-100' : 'bg-gray-100'} p-2 rounded-lg`}>
                              <FiAlertCircle className={`w-4 h-4 ${(selectedUser.overdue_count || 0) > 0 ? 'text-red-600' : 'text-gray-600'}`} />
                            </div>
                            <span className="text-sm font-medium ml-2">เกินกำหนด</span>
                          </div>
                            <span className={`text-xl font-bold ${(selectedUser.overdue_items || 0) > 0 ? 'text-red-600' : 'text-gray-600'}`}>
                            {selectedUser.overdue_items || 0} <span className="text-sm text-gray-500">ชิ้น</span>
                          </span>
                        </div>
                      </div>
                      
                      <div className="bg-white rounded-xl p-4 border border-purple-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center text-gray-600">
                            <div className="bg-purple-100 p-2 rounded-lg">
                              <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                              </svg>
                            </div>
                            <span className="text-sm font-medium ml-2">เบิก - จ่าย</span>
                          </div>
                          <span className="text-xl font-bold text-purple-600">
                            <span className="font-semibold">{selectedUser.total_disbursements || 0}</span>
                            <span className="ml-2 text-sm text-gray-500">รายการ</span>
                            <span className="ml-3 font-semibold">{selectedUser.disbursement_items || 0}</span>
                            <span className="ml-1 text-sm text-gray-500">ชิ้น</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* ข้อมูลวันที่ */}
                <div className="bg-gradient-to-br from-gray-50 to-slate-50 rounded-2xl p-6 border border-gray-200">
                  <div className="flex items-center mb-4">
                    <div className="bg-gray-600 p-2 rounded-xl">
                      <FiCalendar className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-800 ml-3">ข้อมูลการสมัครและอัปเดต</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl p-4 border border-gray-200">
                      <div className="flex items-center text-gray-600 mb-2">
                        <FiCalendar className="w-4 h-4 mr-2 text-green-600" />
                        <span className="text-sm font-medium">วันที่สมัคร</span>
                      </div>
                      <p className="text-gray-900 font-semibold ml-6">
                        {new Date(selectedUser.created_at).toLocaleDateString('th-TH', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    
                    <div className="bg-white rounded-xl p-4 border border-gray-200">
                      <div className="flex items-center text-gray-600 mb-2">
                        <FiClock className="w-4 h-4 mr-2 text-blue-600" />
                        <span className="text-sm font-medium">อัปเดตล่าสุด</span>
                      </div>
                      <p className="text-gray-900 font-semibold ml-6">
                        {new Date(selectedUser.updated_at).toLocaleDateString('th-TH', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    onClick={() => {
                      setSelectedUser(null);
                      handleEditClick(selectedUser);
                    }}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors flex items-center space-x-2 font-medium shadow-lg hover:shadow-xl"
                  >
                    <FiEdit3 className="w-4 h-4" />
                    <span>แก้ไขข้อมูล</span>
                  </button>
                  <button
                    onClick={() => setSelectedUser(null)}
                    className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition-colors font-medium"
                  >
                    ปิด
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* User Form Modal - สำหรับเพิ่ม/แก้ไขผู้ใช้ */}
        <UserFormModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditingUser(null);
          }}
          onSubmit={editingUser ? handleUpdateUser : handleCreateUser}
          user={editingUser}
          isLoading={actionLoading}
        />

        {/* Modal ยืนยันการระงับผู้ใช้ */}
        {showSuspendModal && pendingSuspendUser && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl p-4 sm:p-8 max-w-[90vw] sm:max-w-md w-full mx-2 sm:mx-4 transform transition-all pointer-events-auto">
              <div className="text-center mb-6">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-orange-100 mb-4">
                  <FiPause className="h-8 w-8 text-orange-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการระงับผู้ใช้</h3>
                <p className="text-gray-600">คุณต้องการระงับการใช้งานของผู้ใช้นี้ใช่หรือไม่?</p>
              </div>
              
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-6">
                <div className="flex items-center mb-2">
                  <FiAlertCircle className="text-orange-600 mr-2" />
                  <span className="text-orange-800 font-medium">คำเตือน</span>
                </div>
                <p className="text-orange-700 text-sm mb-3">ผู้ใช้จะไม่สามารถเข้าสู่ระบบได้จนกว่าจะเปิดใช้งานอีกครั้ง</p>
                <div className="bg-white rounded-lg p-3 border border-orange-200">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">ชื่อ:</span>
                      <span className="text-gray-900 font-bold">{pendingSuspendUser.first_name} {pendingSuspendUser.last_name}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">อีเมล:</span>
                      <span className="text-gray-900">{pendingSuspendUser.email}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={cancelSuspend}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition-colors font-medium"
                  disabled={actionLoading}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={confirmSuspend}
                  className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-xl hover:bg-orange-700 transition-colors font-medium flex items-center justify-center"
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      กำลังระงับ...
                    </>
                  ) : (
                    <>
                      <FiPause className="mr-2" />
                      ยืนยันระงับ
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal ยืนยันการลบผู้ใช้ */}
        {showDeleteModal && pendingDeleteUser && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl p-4 sm:p-8 max-w-[90vw] sm:max-w-md w-full mx-2 sm:mx-4 transform transition-all pointer-events-auto">
              <div className="text-center mb-6">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
                  <FiTrash2 className="h-8 w-8 text-red-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการลบผู้ใช้</h3>
                <p className="text-gray-600">คุณแน่ใจหรือไม่ว่าต้องการลบผู้ใช้นี้?</p>
              </div>
              
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
                <div className="flex items-center mb-2">
                  <FiAlertCircle className="text-red-600 mr-2" />
                  <span className="text-red-800 font-medium">คำเตือน</span>
                </div>
                <p className="text-red-700 text-sm mb-3">
                  การลบผู้ใช้จะเป็นการ<strong>ลบถาวร</strong> และไม่สามารถกู้คืนได้<br/>
                  หากต้องการเก็บข้อมูลไว้ กรุณาใช้ปุ่ม "<strong>ปิดใช้งาน</strong>" แทน
                </p>
                <div className="bg-white rounded-lg p-3 border border-red-300">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">ชื่อ:</span>
                      <span className="text-gray-900 font-bold">{pendingDeleteUser.first_name} {pendingDeleteUser.last_name}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">อีเมล:</span>
                      <span className="text-gray-900">{pendingDeleteUser.email}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">เครดิต:</span>
                      <span className="text-gray-900">{pendingDeleteUser.credit || 0}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={cancelDelete}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition-colors font-medium"
                  disabled={actionLoading}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-medium flex items-center justify-center"
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      กำลังลบ...
                    </>
                  ) : (
                    <>
                      <FiTrash2 className="mr-2" />
                      ยืนยันการลบ
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal ยืนยันการเปิดใช้งานผู้ใช้ */}
        {showActivateModal && pendingActivateUser && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl p-4 sm:p-8 max-w-[90vw] sm:max-w-md w-full mx-2 sm:mx-4 transform transition-all pointer-events-auto">
              <div className="text-center mb-6">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
                  <FiPlay className="h-8 w-8 text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการเปิดใช้งานผู้ใช้</h3>
                <p className="text-gray-600">คุณต้องการเปิดใช้งานผู้ใช้นี้ใช่หรือไม่?</p>
              </div>
              
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6">
                <div className="flex items-center mb-2">
                  <FiCheckCircle className="text-green-600 mr-2" />
                  <span className="text-green-800 font-medium">ข้อมูล</span>
                </div>
                <p className="text-green-700 text-sm mb-3">ผู้ใช้จะสามารถเข้าสู่ระบบและใช้งานได้อีกครั้ง</p>
                <div className="bg-white rounded-lg p-3 border border-green-200">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">ชื่อ:</span>
                      <span className="text-gray-900 font-bold">{pendingActivateUser.first_name} {pendingActivateUser.last_name}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">อีเมล:</span>
                      <span className="text-gray-900">{pendingActivateUser.email}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={cancelActivate}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition-colors font-medium"
                  disabled={actionLoading}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={confirmActivate}
                  className="flex-1 px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-medium flex items-center justify-center"
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      กำลังเปิดใช้งาน...
                    </>
                  ) : (
                    <>
                      <FiPlay className="mr-2" />
                      ยืนยันเปิดใช้งาน
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal ยืนยันการแก้ไขข้อมูลผู้ใช้ */}
        {showUpdateConfirmModal && editingUser && pendingUpdateData && (
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl p-4 sm:p-8 max-w-[90vw] sm:max-w-md w-full mx-2 sm:mx-4 transform transition-all pointer-events-auto">
              <div className="text-center mb-6">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 mb-4">
                  <FiEdit3 className="h-8 w-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการแก้ไขข้อมูล</h3>
                <p className="text-gray-600">คุณต้องการบันทึกการเปลี่ยนแปลงใช่หรือไม่?</p>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                <div className="flex items-center mb-2">
                  <FiAlertCircle className="text-blue-600 mr-2" />
                  <span className="text-blue-800 font-medium">ข้อมูลที่จะแก้ไข</span>
                </div>
                <div className="bg-white rounded-lg p-3 border border-blue-200">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center py-1">
                      <span className="text-gray-600 text-sm">ชื่อ-นามสกุล:</span>
                      <span className="text-gray-900 font-bold">{pendingUpdateData.first_name} {pendingUpdateData.last_name}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-t border-gray-100">
                      <span className="text-gray-600 text-sm">อีเมล:</span>
                      <span className="text-gray-900">{pendingUpdateData.email}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-t border-gray-100">
                      <span className="text-gray-600 text-sm">เครดิต:</span>
                      <span className="text-gray-900 font-bold">{pendingUpdateData.credit}</span>
                    </div>
                    {pendingUpdateData.password && (
                      <div className="flex justify-between items-center py-1 border-t border-gray-100">
                        <span className="text-gray-600 text-sm">รหัสผ่าน:</span>
                        <span className="text-orange-600 font-medium">จะเปลี่ยนรหัสผ่านใหม่</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={cancelUpdate}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition-colors font-medium"
                  disabled={actionLoading}
                >
                  ยกเลิก
                </button>
                <button
                  onClick={confirmUpdate}
                  className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium flex items-center justify-center"
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      กำลังบันทึก...
                    </>
                  ) : (
                    <>
                      <FiCheckCircle className="mr-2" />
                      ยืนยันการแก้ไข
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Image Modal */}
        {showImageModal && selectedImage && (
          <div 
            className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[60] p-4 animate-fadeIn"
            onClick={() => {
              setShowImageModal(false);
              setSelectedImage(null);
            }}
          >
            <div 
              className="relative max-w-[95vw] sm:max-w-3xl lg:max-w-5xl w-full transform transition-all duration-300 ease-out scale-100"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header with gradient */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-2xl sm:rounded-t-3xl px-3 py-3 sm:px-6 sm:py-4 flex items-center justify-between shadow-lg">
                <div className="flex items-center space-x-3">
                  <div className="bg-white/20 backdrop-blur-sm p-2 rounded-xl">
                    <FiUser className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-white font-semibold text-lg">รูปโปรไฟล์</h3>
                    {selectedImage.name && (
                      <p className="text-blue-100 text-sm">{selectedImage.name}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowImageModal(false);
                    setSelectedImage(null);
                  }}
                  className="bg-white/20 hover:bg-white/30 text-white rounded-full p-2 transition-all duration-200 hover:rotate-90"
                >
                  <FiX size={24} />
                </button>
              </div>

              {/* Image Container */}
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-b-3xl p-8 shadow-2xl">
                <div className="bg-white rounded-2xl p-4 shadow-inner">
                  <img
                    src={selectedImage.url}
                    alt={selectedImage.name || 'Profile Image'}
                    className="max-w-full max-h-[70vh] object-contain mx-auto rounded-xl shadow-lg"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminUsers;
