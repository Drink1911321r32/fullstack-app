import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  FiClock, FiCheckCircle, FiXCircle, FiCalendar, FiUser, FiPackage,
  FiAlertCircle, FiPlus, FiMinus, FiSend, FiRefreshCw, FiSearch,
  FiFilter, FiEye, FiCreditCard, FiFileText, FiTrash2, FiChevronRight, FiHash,
  FiGrid, FiList, FiTag, FiStar, FiMapPin, FiRepeat
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { STORAGE_KEYS } from '../../constants';
import { equipmentAPI, equipmentTypeAPI, equipmentItemAPI, API_URL, userAPI } from '../../api/api';
import { createBorrowRequest, getUserBorrowings, cancelBorrowing } from '../../api/borrowingService';
import { getTodayString, getCurrentDateTimeLocal, combineDateTimeLocal, formatDateTime } from '../../utils';
import axios from 'axios';

const BorrowEquipment = () => {
  const location = useLocation();
  const [userData, setUserData] = useState(null);
  const [equipment, setEquipment] = useState([]);
  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [borrowRequests, setBorrowRequests] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]); // เปลี่ยนเป็นเก็บ items แทน equipment
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [maxBorrowDays, setMaxBorrowDays] = useState(7); // ค่าเริ่มต้น 7 วัน
    const [penaltyType, setPenaltyType] = useState('day'); // ค่าเริ่มต้น รายวัน
  const [penaltyCredit, setPenaltyCredit] = useState(10); // ค่าเริ่มต้น 10 เครดิต/ชม.
  const [requestDetails, setRequestDetails] = useState({
    purpose: '',
    expected_return_date: (() => {
      const date = new Date();
      // เริ่มต้นที่วันนี้ (ผู้ใช้สามารถเลือกเพิ่มได้ตาม max_borrow_days)
      return date.toISOString().split('T')[0];
    })(),
    expected_return_time: '17:00',
    location: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(8);
  const [showAllRequests, setShowAllRequests] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid or list
  const [sortBy, setSortBy] = useState('equipment_name');
  const [sortOrder, setSortOrder] = useState('asc');
  
  // Modal states
  const [showItemsModal, setShowItemsModal] = useState(false);
  const [selectedEquipmentForItems, setSelectedEquipmentForItems] = useState(null);
  const [equipmentItems, setEquipmentItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);

  // ฟังก์ชัน refresh ข้อมูล user (เครดิต)
  const refreshUserCredit = async () => {
    try {
      console.log('🔄 Refreshing user credit...');
      const response = await userAPI.getUserProfile();
      console.log('📡 API Response:', response);
      
      if (response.data && response.data.success) {
        const updatedUser = response.data.data;
        // console.log('✅ User credit refreshed:', updatedUser.credit);
        // สร้าง object ใหม่เพื่อให้ React detect การเปลี่ยนแปลง
        setUserData({...updatedUser});
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
      } else if (response.success) {
        // บางครั้ง response ไม่มี .data wrapper
        const updatedUser = response.data || response;
        // console.log('✅ User credit refreshed (alt format):', updatedUser.credit);
        // สร้าง object ใหม่เพื่อให้ React detect การเปลี่ยนแปลง
        setUserData({...updatedUser});
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
      } else {
        console.warn('⚠️ Unexpected response format:', response);
      }
    } catch (error) {
      console.error('❌ Error refreshing user credit:', error);
      console.error('❌ Error details:', error.response?.data);
    }
  };

  useEffect(() => {
    // Load user data
    const storedUserData = localStorage.getItem(STORAGE_KEYS.USER);
    if (storedUserData) {
      try {
        const parsedUser = JSON.parse(storedUserData);
        // console.log('📦 Loaded user from localStorage:', parsedUser.credit);
        setUserData(parsedUser);
      } catch (error) {
        console.error('Error parsing user data:', error);
      }
    }

    // Force refresh user credit ทันทีเมื่อเข้าหน้า
    // console.log('🚀 Component mounted - Force refreshing credit...');
    refreshUserCredit();

    const fetchData = async () => {
      // ดึงค่า max_borrow_days จาก settings
      try {
        const response = await axios.get(`${API_URL}/api/users/settings/public/max_borrow_days`);
        if (response.data && response.data.success) {
          const days = Number(response.data.data.setting_value) || 7;
          setMaxBorrowDays(days);
          // ใช้วันนี้เป็น default (ผู้ใช้สามารถเลือกเพิ่มได้ไม่เกิน max_borrow_days)
          const returnDate = new Date();
          setRequestDetails(prev => ({
            ...prev,
            expected_return_date: returnDate.toISOString().split('T')[0]
          }));
        }
      } catch (error) {
        // Using default max_borrow_days: 7
      }
      // ดึงค่า penalty_type จาก settings (เช่น day/hour)
      try {
        const resPenalty = await fetch(`${API_URL}/api/users/settings/public/penalty_type`);
        if (resPenalty.ok) {
          const data = await resPenalty.json();
          if (data && data.success) {
            setPenaltyType(data.data.setting_value || 'day');
          }
        }
      } catch (error) {
        console.warn('Failed to fetch penalty_type setting, using default:', error);
        // Silently use default 'day'
      }
      
      // ดึงค่า penalty_credit_per_hour จาก settings
      try {
        const resCredit = await fetch(`${API_URL}/api/users/settings/public/penalty_credit_per_hour`);
        if (resCredit.ok) {
          const data = await resCredit.json();
          if (data && data.success) {
            setPenaltyCredit(Number(data.data.setting_value) || 10);
          }
        }
      } catch (error) {
        console.warn('Failed to fetch penalty_credit_per_hour setting, using default:', error);
        // Silently use default 10
      }
      
      await fetchEquipmentTypes();
      await fetchLoanableEquipment();
      await fetchBorrowRequests();
    };
    fetchData();
  }, []);

  // Listen for credit changes via storage event
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'user_credit_updated' || e.key === STORAGE_KEYS.USER) {
        // console.log('💾 Storage changed - refreshing credit');
        refreshUserCredit();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    
    // Custom event for same-tab updates
    const handleCustomEvent = () => {
      // console.log('📢 Custom event received - refreshing credit');
      refreshUserCredit();
    };
    window.addEventListener('userCreditUpdated', handleCustomEvent);

    // Auto-refresh เครดิตทุก 5 วินาที (ลดเหลือ 5 วินาทีเพื่อให้เร็วขึ้น)
    const intervalId = setInterval(() => {
      // console.log('⏱️ Auto-refresh credit (5s interval)');
      refreshUserCredit();
    }, 5000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('userCreditUpdated', handleCustomEvent);
      clearInterval(intervalId);
    };
  }, []);

  // Auto-select equipment ที่ส่งมาจาก EquipmentBrowser
  useEffect(() => {
    if (location.state?.selectedEquipment && equipment.length > 0) {
      const selectedEq = location.state.selectedEquipment;
      // เปิด modal เลือก items ทันที
      viewEquipmentItems(selectedEq);
      // Clear state เพื่อไม่ให้ auto-select ซ้ำ
      window.history.replaceState({}, document.title);
    }
  }, [location.state, equipment]);

  // ป้องกัน body scroll เมื่อเปิด modal
  useEffect(() => {
    if (showItemsModal) {
      // บันทึก scroll position ปัจจุบัน
      const scrollY = window.scrollY;
      // ป้องกัน body scroll
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
    } else {
      // คืนค่า body scroll
      const scrollY = document.body.style.top;
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      // คืนค่า scroll position
      if (scrollY) {
        window.scrollTo(0, parseInt(scrollY || '0') * -1);
      }
    }
    return () => {
      // Cleanup เมื่อ component unmount
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
    };
  }, [showItemsModal]);

  const fetchLoanableEquipment = async () => {
    try {
      setLoading(true);
      const response = await equipmentAPI.getAll();
      
      let equipmentData = [];
      if (response && response.success && Array.isArray(response.data)) {
        equipmentData = response.data;
      } else if (Array.isArray(response)) {
        equipmentData = response;
      }

      setEquipment(equipmentData);
    } catch (error) {
      console.error('Error fetching equipment:', error);
      setEquipment([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchEquipmentTypes = async () => {
    try {
      const response = await equipmentTypeAPI.getAll();
      if (response && response.success && Array.isArray(response.data)) {
        setEquipmentTypes(response.data);
      }
    } catch (error) {
      console.error('Error fetching equipment types:', error);
    }
  };

  const fetchBorrowRequests = async () => {
    try {
      setLoading(true);
      const response = await getUserBorrowings();
      const data = response.data || response;
      
      const formattedData = Array.isArray(data) ? data.map(item => ({
        ...item,
        id: item.transaction_id || item.id
      })) : [];
      
      setBorrowRequests(formattedData);
    } catch (error) {
      console.error('Error fetching borrow requests:', error);
      setBorrowRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelRequest = async (transactionId) => {
    if (!window.confirm('ต้องการยกเลิกคำขอยืมนี้ใช่หรือไม่?')) {
      return;
    }

    try {
      setLoading(true);
      await cancelBorrowing(transactionId);
      toast.success('ยกเลิกคำขอยืมสำเร็จ');
      await fetchBorrowRequests();
    } catch (error) {
      console.error('Error cancelling request:', error);
      toast.error('ไม่สามารถยกเลิกคำขอยืมได้');
    } finally {
      setLoading(false);
    }
  };

  const getFilteredEquipment = () => {
    let filtered = equipment.filter(item => {
      const matchesSearch = searchTerm === '' || 
        item.equipment_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.model?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesType = typeFilter === 'all' || item.type_id?.toString() === typeFilter;

      const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
      const isLoanType = equipmentType?.usage_type === 'Loan';
      
      // แสดงเฉพาะอุปกรณ์ที่มีชิ้นพร้อมให้ยืม (quantity_available > 0)
      const hasAvailableItems = (item.quantity_available || 0) > 0;

      return matchesSearch && matchesType && isLoanType && hasAvailableItems;
    });

    // Sort
    filtered.sort((a, b) => {
      let aVal = a[sortBy];
      let bVal = b[sortBy];
      
      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      
      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    return filtered;
  };

  // ดูรายการ Items ของอุปกรณ์
  const viewEquipmentItems = async (equipment) => {
    try {
      setLoadingItems(true);
      setSelectedEquipmentForItems(equipment);
      setShowItemsModal(true);
      
      const response = await equipmentItemAPI.getItemsByEquipmentId(equipment.equipment_id);
      
      // แสดงทุก items พร้อมสถานะของแต่ละชิ้น
      const allItems = (response.data || [])
        .map(item => ({
          ...item,
          equipment_name: equipment.equipment_name,
          equipment_model: equipment.model,
          equipment_credit: equipment.credit
        }));
      
      setEquipmentItems(allItems);
    } catch (error) {
      console.error('Error fetching equipment items:', error);
      toast.error('ไม่สามารถโหลดรายการอุปกรณ์ได้');
      setEquipmentItems([]);
    } finally {
      setLoadingItems(false);
    }
  };

  // เพิ่ม item ลงรถเข็น
  const addItemToCart = (item) => {
    // ตรวจสอบว่า item นี้ถูกเลือกไปแล้วหรือไม่
    const alreadySelected = selectedItems.find(selected => selected.item_id === item.item_id);
    
    if (alreadySelected) {
      toast.info('รายการนี้ถูกเลือกไว้แล้ว');
      return;
    }

    setSelectedItems([...selectedItems, item]);
    toast.success(`เพิ่ม ${item.equipment_name} #${item.serial_number} ลงรถเข็นแล้ว`);
    
    // ปิด modal ก่อน แล้วค่อย scroll ไปที่รายการที่เลือก
    setTimeout(() => {
      setShowItemsModal(false);
      setSelectedEquipmentForItems(null);
      setEquipmentItems([]);
      
      // รอให้ modal ปิดเสร็จแล้วค่อย scroll
      setTimeout(() => {
        const element = document.getElementById('shopping-cart-section');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }, 150);
  };

  // ลบ item จากรถเข็น
  const removeItemFromCart = (itemId) => {
    setSelectedItems(selectedItems.filter(item => item.item_id !== itemId));
  };

  // คำนวณเครดิตรวม
  const getTotalCredit = () => {
    return selectedItems.reduce((total, item) => total + parseFloat(item.equipment_credit || 0), 0);
  };

  // ส่งคำขอยืม
  const submitBorrowRequest = async () => {
    // Validation
    if (selectedItems.length === 0) {
      toast.error('กรุณาเลือกอุปกรณ์ที่ต้องการยืม');
      return;
    }

    if (!requestDetails.purpose || requestDetails.purpose.trim() === '') {
      toast.error('กรุณาระบุวัตถุประสงค์การยืม');
      return;
    }

    if (requestDetails.purpose.length > 500) {
      toast.error('วัตถุประสงค์ต้องไม่เกิน 500 ตัวอักษร');
      return;
    }
    
    if (!/^[ก-๙\s]+$/.test(requestDetails.purpose.trim())) {
      toast.error('วัตถุประสงค์ต้องเป็นภาษาไทยเท่านั้น ห้ามมีอักขระพิเศษ');
      return;
    }


    // ตรวจสอบวัน-เวลาคืนต้องมากกว่าวัน-เวลายืม (ปัจจุบัน)
    const now = new Date();
    const returnDateTime = new Date(`${requestDetails.expected_return_date}T${requestDetails.expected_return_time || '17:00'}`);
    if (returnDateTime <= now) {
      toast.error('วันและเวลาคืนต้องมากกว่าวันและเวลายืม');
      return;
    }

    // ตรวจสอบระยะเวลายืมไม่เกินที่กำหนด (ชั่วโมงหรือวัน)
    const diffMs = returnDateTime - now;
    const diffHours = diffMs / (1000 * 60 * 60);
    
    if (penaltyType === 'day') {
      // ถ้าเป็นรายวัน ตรวจสอบเป็นวัน
      const diffDays = Math.ceil(diffHours / 24);
      if (diffDays > maxBorrowDays) {
        toast.error(`สามารถยืมได้สูงสุด ${maxBorrowDays} วันเท่านั้น`);
        return;
      }
    } else {
      // ถ้าเป็นรายชั่วโมง ตรวจสอบเป็นชั่วโมง (เข้มงวด)
      if (diffHours > maxBorrowDays) {
        const maxReturnTime = new Date(now.getTime() + (maxBorrowDays * 60 * 60 * 1000));
        const maxReturnTimeStr = maxReturnTime.toLocaleString('th-TH', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
        toast.error(`สามารถยืมได้สูงสุด ${maxBorrowDays} ชั่วโมงเท่านั้น (คืนภายใน ${maxReturnTimeStr} น.)`);
        return;
      }
    }

    if (!requestDetails.location || requestDetails.location.trim() === '') {
      toast.error('กรุณาระบุสถานที่ใช้งาน');
      return;
    }

    if (requestDetails.location.length > 255) {
      toast.error('สถานที่ใช้งานต้องไม่เกิน 255 ตัวอักษร');
      return;
    }
    
    if (!/^[ก-๙a-zA-Z0-9\s\-/()]+$/.test(requestDetails.location.trim())) {
      toast.error('สถานที่ใช้งานมีอักขระที่ไม่ถูกต้อง');
      return;
    }

    // ตรวจสอบเครดิต
    const totalCredit = getTotalCredit();
    if (userData && totalCredit > userData.credit) {
      toast.error(`เครดิตไม่เพียงพอ (ต้องการ ${totalCredit} แต่มี ${userData.credit})`);
      return;
    }

    try {
      setLoading(true);
       
      // จัดกลุ่ม items ตาม equipment_id
      const equipmentGroups = {};
      selectedItems.forEach(item => {
        if (!equipmentGroups[item.equipment_id]) {
          equipmentGroups[item.equipment_id] = [];
        }
        equipmentGroups[item.equipment_id].push(item.item_id);
      });

      // สร้างข้อมูลสำหรับส่งไป API
      const expectedReturnDateTime = combineDateTimeLocal(
        requestDetails.expected_return_date,
        requestDetails.expected_return_time
      );

      const requestData = {
        borrow_date: getCurrentDateTimeLocal(),
        expected_return_date: expectedReturnDateTime,
        purpose: requestDetails.purpose,
        location: requestDetails.location,
        equipment: Object.keys(equipmentGroups).map(equipment_id => ({
          equipment_id: parseInt(equipment_id),
          item_ids: equipmentGroups[equipment_id] // ส่ง array ของ item_ids
        }))
      };
      
      const response = await createBorrowRequest(requestData);
      
      toast.success(response.message || 'ส่งคำขอยืมอุปกรณ์สำเร็จ');
      
      // Reset form
      setSelectedItems([]);
      setRequestDetails({
        purpose: '',
        expected_return_date: (() => {
          const date = new Date();
          // เริ่มต้นที่วันนี้ (ผู้ใช้สามารถเลือกเพิ่มได้ตาม max_borrow_days)
          return date.toISOString().split('T')[0];
        })(),
        expected_return_time: '17:00',
        location: ''
      });
      
      await fetchBorrowRequests();
      await fetchLoanableEquipment();
      
    } catch (error) {
      console.error('Error submitting request:', error);
      toast.error(error.response?.data?.message || 'ไม่สามารถส่งคำขอยืมได้');
    } finally {
      setLoading(false);
    }
  };

  // แปลงสถานะเป็นภาษาไทย
  const translateStatus = (status) => {
    const statusMap = {
      'Available': { text: 'พร้อมใช้งาน', color: 'green', icon: FiCheckCircle },
      'Borrowed': { text: 'ถูกยืม', color: 'yellow', icon: FiClock },
      'Reserved': { text: 'ถูกจอง', color: 'yellow', icon: FiClock },
      'Maintenance': { text: 'อยู่ระหว่างซ่อมบำรุง', color: 'blue', icon: FiAlertCircle },
      'Repairing': { text: 'อยู่ระหว่างซ่อมบำรุง', color: 'blue', icon: FiAlertCircle },
      'Damaged': { text: 'ชำรุด', color: 'red', icon: FiXCircle },
      'Lost': { text: 'สูญหาย', color: 'gray', icon: FiXCircle }
    };
    return statusMap[status] || { text: status, color: 'gray', icon: FiAlertCircle };
  };

  // Pagination
  const filteredEquipment = getFilteredEquipment();
  const totalPages = Math.ceil(filteredEquipment.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentEquipment = filteredEquipment.slice(startIndex, startIndex + itemsPerPage);

  return (
    <div className="bg-gray-50 min-h-screen p-3 xs:p-4 sm:p-5 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-4 xs:mb-5 sm:mb-6 md:mb-8">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg xs:rounded-xl sm:rounded-2xl p-4 xs:p-5 sm:p-6 text-white shadow-xl">
            {/* Mobile Layout (single scrollable row) */}
            <div className="lg:hidden">
              <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-2 -mx-2 px-2 sm:mx-0 sm:px-0">
                <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                  <div className="bg-white/20 backdrop-blur-sm p-2 sm:p-3 rounded-xl border border-white/30">
                    <FiRepeat className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-white drop-shadow-lg whitespace-nowrap">ยืม-คืนอุปกรณ์</h1>
                    <p className="text-blue-100 font-medium text-sm sm:text-base whitespace-nowrap">เลือกอุปกรณ์รายชิ้นพร้อม Serial Number</p>
                    <div className="flex items-center mt-1 gap-2 text-xs sm:text-sm">
                      <span className="bg-white/20 px-2 sm:px-3 py-1 rounded-full border border-white/30 flex items-center whitespace-nowrap">
                        <FiStar className="w-3 h-3 sm:w-4 sm:h-4 mr-1 text-yellow-300" />
                        <span className="text-white font-semibold">สำหรับผู้ใช้งาน</span>
                      </span>
                      <span className="text-blue-100 font-medium whitespace-nowrap">
                        พบ <span className="text-white font-bold">{filteredEquipment.length}</span> รายการ
                      </span>
                    </div>
                  </div>
                </div>
                {/* Credit Card */}
                {userData && (
                  <div className="relative group flex-shrink-0" key={`credit-${userData.credit}-${Date.now()}`}>
                    <div className="bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-500 p-[2px] rounded-xl shadow-2xl hover:shadow-pink-500/50 transition-all duration-300 transform hover:scale-105">
                      <div className="bg-gradient-to-r from-white/95 to-white/90 backdrop-blur-xl rounded-xl px-3 sm:px-5 py-2 sm:py-3">
                        <div className="absolute top-1 right-2 w-10 h-10 bg-gradient-to-br from-yellow-300/20 to-orange-300/20 rounded-full blur-xl"></div>
                        <div className="absolute bottom-1 left-2 w-6 h-6 bg-gradient-to-br from-pink-300/20 to-purple-300/20 rounded-full blur-lg"></div>
                        <div className="relative flex items-center space-x-2">
                          <div className="p-1.5 sm:p-2.5 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg shadow-lg flex-shrink-0">
                            <FiCreditCard className="w-3 h-3 sm:w-4 sm:h-4 md:w-5 md:h-5 text-white" />
                          </div>
                          <div>
                            <div className="text-[8px] sm:text-[10px] font-bold bg-gradient-to-r from-orange-600 to-pink-600 bg-clip-text text-transparent uppercase tracking-wider">
                              เครดิต
                            </div>
                            <div className="flex items-baseline space-x-0.5 sm:space-x-1">
                              <span className={`text-lg sm:text-xl md:text-2xl font-black bg-gradient-to-r ${
                                (userData?.credit || 0) < 0 
                                  ? 'from-red-600 via-red-500 to-orange-500' 
                                  : 'from-orange-600 via-pink-600 to-purple-600'
                              } bg-clip-text text-transparent`}>
                                {userData?.credit ?? 0}
                              </span>
                              <span className="text-xs font-semibold text-gray-500">คะแนน</span>
                            </div>
                          </div>
                          <div className="flex flex-col space-y-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500"></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-orange-400 to-pink-500"></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-pink-400 to-purple-500"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <button
                  onClick={() => {
                    fetchLoanableEquipment();
                    refreshUserCredit();
                  }}
                  className="bg-white/20 hover:bg-white/30 p-2 sm:p-3 rounded-xl transition-all duration-300 border border-white/30 flex-shrink-0"
                  title="รีเฟรชข้อมูล"
                >
                  <FiRefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Desktop Layout (original horizontal with credit on right) */}
            <div className="hidden lg:flex lg:items-center lg:justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/30 flex-shrink-0">
                  <FiRepeat className="w-8 h-8 text-white" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-3xl font-bold text-white drop-shadow-lg truncate">ยืม-คืนอุปกรณ์</h1>
                  <p className="text-blue-100 mt-1 font-medium">เลือกอุปกรณ์รายชิ้นพร้อม Serial Number</p>
                  <div className="flex items-center mt-2 space-x-4 text-sm flex-wrap gap-2">
                    <span className="bg-white/20 px-3 py-1 rounded-full border border-white/30 flex items-center flex-shrink-0">
                      <FiStar className="w-4 h-4 mr-1 text-yellow-300 flex-shrink-0" />
                      <span className="text-white font-semibold">สำหรับผู้ใช้งาน</span>
                    </span>
                    <span className="text-blue-100 font-medium flex-shrink-0">
                      พบ <span className="text-white font-bold">{filteredEquipment.length}</span> รายการ
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {userData && (
                  <div className="relative group" key={`credit-${userData.credit}-${Date.now()}`}>
                    <div className="bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-500 p-[2px] rounded-xl shadow-2xl hover:shadow-pink-500/50 transition-all duration-300 transform hover:scale-105">
                      <div className="bg-gradient-to-r from-white/95 to-white/90 backdrop-blur-xl rounded-xl px-5 py-3">
                        <div className="absolute top-1 right-2 w-10 h-10 bg-gradient-to-br from-yellow-300/20 to-orange-300/20 rounded-full blur-xl"></div>
                        <div className="absolute bottom-1 left-2 w-6 h-6 bg-gradient-to-br from-pink-300/20 to-purple-300/20 rounded-full blur-lg"></div>
                        <div className="relative flex items-center space-x-4">
                          <div className="p-2.5 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg shadow-lg flex-shrink-0">
                            <FiCreditCard className="w-5 h-5 text-white" />
                          </div>
                          <div className="flex items-center space-x-3">
                            <div>
                              <div className="text-[10px] font-bold bg-gradient-to-r from-orange-600 to-pink-600 bg-clip-text text-transparent uppercase tracking-wider mb-0.5">
                                เครดิต
                              </div>
                              <div className="flex items-baseline space-x-1">
                                <span className={`text-2xl font-black bg-gradient-to-r ${
                                  (userData?.credit || 0) < 0 
                                    ? 'from-red-600 via-red-500 to-orange-500' 
                                    : 'from-orange-600 via-pink-600 to-purple-600'
                                } bg-clip-text text-transparent`}>
                                  {userData?.credit ?? 0}
                                </span>
                                <span className="text-xs font-semibold text-gray-500">คะแนน</span>
                              </div>
                            </div>
                            <div className="flex flex-col space-y-1 ml-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500"></div>
                              <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-orange-400 to-pink-500"></div>
                              <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-pink-400 to-purple-500"></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <button
                  onClick={() => {
                    fetchLoanableEquipment();
                    refreshUserCredit();
                  }}
                  className="bg-white/20 hover:bg-white/30 p-3 rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 flex-shrink-0"
                  title="รีเฟรชข้อมูล"
                >
                  <FiRefreshCw className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <FiFilter className="mr-2" />
                ค้นหาและกรองข้อมูล
              </h3>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                {/* Search */}
                <div>
                  <div className="relative">
                    <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="ค้นหาชื่อ, รุ่น..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                    />
                  </div>
                </div>
                
                {/* Type Filter */}
                <div>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="w-full py-3 px-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="all">🏷️ ทุกประเภท</option>
                    {equipmentTypes
                      .filter(type => type.usage_type === 'Loan')
                      .map(type => (
                        <option key={type.type_id} value={type.type_id}>
                          🔄 {type.type_name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Sort */}
                <div className="flex space-x-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="flex-1 py-3 px-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="equipment_name">เรียงตามชื่อ</option>
                    <option value="credit">เรียงตามเครดิต</option>
                    <option value="quantity">เรียงตามจำนวน</option>
                  </select>
                  <button
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="px-4 py-3 bg-gray-100 border border-gray-300 rounded-xl hover:bg-gray-200 transition-all duration-300"
                  >
                    {sortOrder === 'asc' ? '⬆️' : '⬇️'}
                  </button>
                </div>
              </div>
            </div>
          </div>


        {/* Equipment Display */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-8 py-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-100 p-3 rounded-xl">
                  <FiPackage className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">📦 รายการอุปกรณ์</h2>
                  <p className="text-gray-600 text-sm">อุปกรณ์ยืม-คืนที่พร้อมใช้งาน</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-8">
            {loading ? (
              <div className="py-20 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                <p className="mt-3 text-gray-600">กำลังโหลดข้อมูล...</p>
              </div>
            ) : currentEquipment.length === 0 ? (
              <div className="py-20 text-center">
                <FiPackage className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">ไม่พบอุปกรณ์ที่ค้นหา</p>
              </div>
            ) : (
              <>
                {viewMode === 'grid' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3 md:gap-4 lg:gap-6 items-stretch">
                    {currentEquipment.map((item) => {
                      const statusInfo = translateStatus(item.status);
                      const StatusIcon = statusInfo.icon;
                      const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
                      
                      return (
                        <div key={item.equipment_id} className="bg-white border border-gray-200 rounded-lg p-1.5 sm:p-2 md:p-4 lg:p-6 hover:shadow-lg transition-all duration-300 cursor-pointer transform hover:-translate-y-1 flex flex-col h-full"
                             onClick={() => viewEquipmentItems(item)}>
                          {/* Image */}
                          <div className="aspect-square mb-1 sm:mb-2 md:mb-3 bg-gray-100 rounded-lg overflow-hidden">
                            {item.image_path ? (
                              <img 
                                src={`${API_URL}${item.image_path}`}
                                alt={item.equipment_name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <FiPackage className="w-12 h-12 text-gray-400" />
                              </div>
                            )}
                          </div>

                          {/* Equipment Info */}
                          <div className="space-y-0.5 sm:space-y-1 md:space-y-2 lg:space-y-3">
                            <h3 className="font-semibold text-gray-900 text-[10px] sm:text-xs md:text-sm lg:text-base line-clamp-1 sm:line-clamp-2" title={item.equipment_name}>{item.equipment_name}</h3>
                            <p className="text-[9px] sm:text-[10px] md:text-xs lg:text-sm text-gray-600 line-clamp-1 sm:line-clamp-2" title={`รุ่น: ${item.model}`}>รุ่น: {item.model}</p>
                            
                            {/* Type Badge */}
                            <div className="flex items-center">
                              <FiTag className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 text-gray-400 mr-0.5" />
                              <span className="text-[8px] sm:text-[9px] md:text-[10px] lg:text-xs px-1.5 sm:px-2 md:px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 truncate">
                                {equipmentType?.type_name}
                              </span>
                            </div>

                            {/* Status with quantities */}
                            <div className="space-y-0.5 sm:space-y-1 md:space-y-2">
                              <div className="flex items-center">
                                <StatusIcon className={`w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 mr-0.5 sm:mr-1 text-${statusInfo.color}-500`} />
                                <span className={`text-[8px] sm:text-[9px] md:text-xs lg:text-sm font-medium text-${statusInfo.color}-600 truncate`}>
                                  {statusInfo.text}
                                </span>
                              </div>
                              {/* Quantity breakdown */}
                              <div className="flex flex-wrap gap-0.5 sm:gap-1 text-[7px] sm:text-[8px] md:text-[10px] lg:text-xs">
                                {item.quantity_available > 0 && (
                                  <span className="px-1 sm:px-1.5 md:px-2 py-0.5 bg-green-600 text-white rounded-full font-semibold whitespace-nowrap">
                                    ✅ {item.quantity_available} {item.unit || 'ชิ้น'}
                                  </span>
                                )}
                                {item.quantity_borrowed > 0 && (
                                  <span className="px-1 sm:px-1.5 md:px-2 py-0.5 bg-orange-600 text-white rounded-full font-semibold whitespace-nowrap">
                                    📦 {item.quantity_borrowed} {item.unit || 'ชิ้น'}
                                  </span>
                                )}
                                {item.quantity_maintenance > 0 && (
                                  <span className="px-1 sm:px-1.5 md:px-2 py-0.5 bg-blue-600 text-white rounded-full font-semibold whitespace-nowrap">
                                    🔧 {item.quantity_maintenance} {item.unit || 'ชิ้น'}
                                  </span>
                                )}
                                {item.quantity_damaged > 0 && (
                                  <span className="px-1 sm:px-1.5 md:px-2 py-0.5 bg-red-600 text-white rounded-full font-semibold whitespace-nowrap">
                                    ❌ {item.quantity_damaged} {item.unit || 'ชิ้น'}
                                  </span>
                                )}
                                {item.quantity_lost > 0 && (
                                  <span className="px-1 sm:px-1.5 md:px-2 py-0.5 bg-gray-700 text-white rounded-full font-semibold whitespace-nowrap">
                                    🔍 {item.quantity_lost} {item.unit || 'ชิ้น'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Credit & Quantity */}
                            <div className="flex flex-col sm:flex-row justify-between gap-0.5 sm:gap-1 text-[8px] sm:text-[9px] md:text-xs lg:text-sm text-gray-600 mb-auto">
                              <span className="flex items-center whitespace-nowrap">
                                <FiCreditCard className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 mr-0.5 flex-shrink-0" />
                                <span className="font-medium text-indigo-600">{item.credit}</span>
                              </span>
                              <span className="truncate">จำนวน: <span className="font-medium">{item.quantity || 1}</span></span>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                viewEquipmentItems(item);
                              }}
                              className="w-full bg-blue-600 text-white py-1.5 sm:py-2 md:py-2 px-2 sm:px-3 md:px-4 rounded-lg hover:bg-blue-700 transition-all duration-300 flex items-center justify-center mt-auto text-[10px] sm:text-[11px] md:text-xs lg:text-sm font-medium whitespace-nowrap"
                            >
                              <FiEye className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 mr-1 flex-shrink-0" />
                              เลือกรายการ
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  // List View
                  <div className="space-y-4">
                    {currentEquipment.map((item) => {
                      const statusInfo = translateStatus(item.status);
                      const StatusIcon = statusInfo.icon;
                      const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
                      
                      return (
                        <div key={item.equipment_id} className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-300 cursor-pointer"
                             onClick={() => viewEquipmentItems(item)}>
                          <div className="flex items-center space-x-6">
                            {/* Image */}
                            <div className="w-24 h-24 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                              {item.image_path ? (
                                <img 
                                  src={`${API_URL}${item.image_path}`}
                                  alt={item.equipment_name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.target.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <FiPackage className="w-8 h-8 text-gray-400" />
                                </div>
                              )}
                            </div>

                            {/* Equipment Info */}
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4">
                              <div>
                                <h3 className="font-semibold text-gray-900 text-lg">{item.equipment_name}</h3>
                                <p className="text-sm text-gray-600">รุ่น: {item.model}</p>
                              </div>

                              <div>
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                  <FiTag className="w-3 h-3 mr-1" />
                                  {equipmentType?.type_name}
                                </span>
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center">
                                  <StatusIcon className={`w-4 h-4 mr-2 text-${statusInfo.color}-500`} />
                                  <span className={`text-sm font-medium text-${statusInfo.color}-600`}>
                                    {statusInfo.text}
                                  </span>
                                </div>
                                {/* Quantity breakdown */}
                                <div className="flex flex-wrap gap-1 text-xs">
                                  {item.quantity_available > 0 && (
                                    <span className="px-1.5 py-0.5 bg-green-600 text-white rounded font-semibold">
                                      ✅ {item.quantity_available} {item.unit || 'ชิ้น'}
                                    </span>
                                  )}
                                  {item.quantity_borrowed > 0 && (
                                    <span className="px-1.5 py-0.5 bg-orange-600 text-white rounded font-semibold">
                                      📦 {item.quantity_borrowed} {item.unit || 'ชิ้น'}
                                    </span>
                                  )}
                                  {item.quantity_maintenance > 0 && (
                                    <span className="px-1.5 py-0.5 bg-blue-600 text-white rounded font-semibold">
                                      🔧 {item.quantity_maintenance} {item.unit || 'ชิ้น'}
                                    </span>
                                  )}
                                  {item.quantity_damaged > 0 && (
                                    <span className="px-1.5 py-0.5 bg-red-600 text-white rounded font-semibold">
                                      ❌ {item.quantity_damaged} {item.unit || 'ชิ้น'}
                                    </span>
                                  )}
                                  {item.quantity_lost > 0 && (
                                    <span className="px-1.5 py-0.5 bg-gray-700 text-white rounded font-semibold">
                                      🔍 {item.quantity_lost} {item.unit || 'ชิ้น'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-4 text-sm text-gray-600">
                                  <span className="flex items-center">
                                    <FiCreditCard className="w-4 h-4 mr-1" />
                                    <span className="font-medium text-indigo-600">{item.credit}</span>
                                  </span>
                                </div>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    viewEquipmentItems(item);
                                  }}
                                  className="text-blue-500 hover:text-blue-700 transition-colors"
                                >
                                  <FiEye className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center mt-8 space-x-2">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ก่อนหน้า
                    </button>
                    <span className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-300 rounded-lg">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="px-4 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ถัดไป
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Shopping Cart & Requests - Sidebar */}
        <div id="shopping-cart-section" className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Shopping Cart */}
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 via-emerald-600 to-green-600 px-3 sm:px-5 py-3 sm:py-4 text-white">
              <h3 className="text-base sm:text-lg font-black flex items-center">
                <div className="p-1.5 sm:p-2 bg-white/20 backdrop-blur-sm rounded-lg mr-2 sm:mr-3">
                  <FiPackage className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <span className="text-sm sm:text-base">รายการที่เลือก</span>
                <span className="ml-2 px-2 sm:px-3 py-0.5 sm:py-1 bg-white/30 backdrop-blur-sm rounded-full text-xs sm:text-sm font-black">
                  {selectedItems.length}
                </span>
              </h3>
            </div>
            <div className="p-3 sm:p-5 max-h-96 overflow-y-auto">
              {selectedItems.length === 0 ? (
                <div className="text-center py-6 sm:py-8">
                  <div className="p-3 sm:p-4 bg-gray-100 rounded-full w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-3 flex items-center justify-center">
                    <FiPackage className="w-8 h-8 sm:w-10 sm:h-10 text-gray-400" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-gray-600">ยังไม่มีรายการที่เลือก</p>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-1">เลือกอุปกรณ์ที่ต้องการยืม</p>
                </div>
              ) : (
                <div className="space-y-2 sm:space-y-3">
                  {selectedItems.map((item) => (
                    <div key={item.item_id} className="border-2 border-gray-200 rounded-lg sm:rounded-xl p-2.5 sm:p-4 hover:border-green-400 hover:shadow-md transition-all duration-200 bg-gradient-to-br from-white to-green-50/30">
                      <div className="flex items-start justify-between mb-1.5 sm:mb-2">
                        <div className="flex-1 min-w-0 pr-1">
                          <h4 className="font-bold text-gray-900 text-xs sm:text-sm mb-1 line-clamp-1">{item.equipment_name}</h4>
                          <div className="flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs flex-wrap">
                            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs font-bold whitespace-nowrap">
                              #{item.serial_number}
                            </span>
                            <span className="text-gray-600 font-medium truncate text-[10px] sm:text-xs">{item.equipment_model}</span>
                          </div>
                          {item.location && (
                            <p className="text-[10px] sm:text-xs text-gray-500 mt-1 flex items-center line-clamp-1">
                              <FiMapPin className="mr-1 w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" /> 
                              <span className="truncate">{item.location}</span>
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => removeItemFromCart(item.item_id)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 sm:p-2 rounded-lg flex-shrink-0 transition-all"
                        >
                          <FiTrash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                      </div>
                      <div className="text-right mt-1.5 sm:mt-2">
                        <span className="inline-flex items-center bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg text-[10px] sm:text-xs font-black">
                          <FiCreditCard className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-1" />
                          {item.equipment_credit} เครดิต
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="border-t-2 border-gray-200 pt-3 sm:pt-4 mt-3 sm:mt-4">
                    <div className="flex justify-between items-center bg-gradient-to-r from-green-50 to-emerald-50 px-3 sm:px-4 py-2 sm:py-3 rounded-lg sm:rounded-xl">
                      <span className="text-sm sm:text-base font-black text-gray-700">รวมทั้งหมด:</span>
                      <span className="text-lg sm:text-2xl font-black text-transparent bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text">
                        {getTotalCredit()} เครดิต
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Request Form */}
            {selectedItems.length > 0 && (
              <div className="border-t border-gray-200 p-5">
                <h3 className="text-sm font-semibold text-gray-800 flex items-center mb-4">
                  <FiFileText className="mr-2 w-4 h-4" />
                  รายละเอียดการยืม
                </h3>
                <div className="space-y-3">

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      วัตถุประสงค์ <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      value={requestDetails.purpose}
                      onChange={(e) => setRequestDetails({...requestDetails, purpose: e.target.value})}
                      className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows="2"
                      placeholder="ระบุวัตถุประสงค์"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    {/* แสดงวันและเวลายืม */}
                    <div className="col-span-2 mb-2">
                      <div className="flex items-center text-[10px] sm:text-sm text-purple-700">
                        <FiClock className="mr-1 sm:mr-2 text-purple-400 w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <span className="font-bold">วันเวลายืม: </span>
                          <span className="font-semibold text-gray-800">
                            {new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} เวลา {('0' + new Date().getHours()).slice(-2)}:{('0' + new Date().getMinutes()).slice(-2)} น.
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] sm:text-xs font-medium text-gray-700 mb-1">
                        วันที่คืน <span className="text-red-500">*</span>
                        <span className="text-gray-500 text-[9px] sm:text-xs ml-1">
                          (สูงสุด {maxBorrowDays} {penaltyType === 'day' ? 'วัน' : 'ชั่วโมง'})
                        </span>
                      </label>
                      <div className="bg-white border-2 border-blue-300 rounded-lg px-2 sm:px-4 py-1.5 sm:py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-200 transition-all">
                        <div className="flex items-center gap-1 sm:gap-2">
                          <FiCalendar className="text-blue-600 w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                          <input
                            type="date"
                            value={requestDetails.expected_return_date}
                            onChange={(e) => setRequestDetails({...requestDetails, expected_return_date: e.target.value})}
                            min={new Date().toISOString().split('T')[0]}
                            max={(() => {
                              const maxDate = new Date();
                              if (penaltyType === 'day') {
                                maxDate.setDate(maxDate.getDate() + maxBorrowDays);
                              } else {
                                maxDate.setHours(maxDate.getHours() + maxBorrowDays);
                              }
                              return maxDate.toISOString().split('T')[0];
                            })()}
                            className="flex-1 bg-transparent border-0 p-0 text-[11px] sm:text-base font-semibold text-blue-800 focus:outline-none focus:ring-0 cursor-pointer"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] sm:text-xs font-medium text-gray-700 mb-1">
                        เวลาที่คืน <span className="text-red-500">*</span>
                      </label>
                      <div className="bg-blue-50 border border-blue-300 rounded-lg px-2 sm:px-4 py-1.5 sm:py-2.5">
                        <div className="flex items-center gap-1 sm:gap-2">
                          <FiClock className="text-blue-600 w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                          <input
                            type="time"
                            value={requestDetails.expected_return_time}
                            onChange={(e) => setRequestDetails({...requestDetails, expected_return_time: e.target.value})}
                            className="flex-1 bg-transparent border-0 p-0 text-[11px] sm:text-base font-semibold text-blue-800 focus:outline-none focus:ring-0"
                            step="60"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* แสดงสรุปเวลา */}
                  {selectedItems.length > 0 && (() => {
                    const now = new Date();
                    const maxReturnTime = new Date();
                    if (penaltyType === 'day') {
                      maxReturnTime.setDate(maxReturnTime.getDate() + maxBorrowDays);
                    } else {
                      maxReturnTime.setHours(maxReturnTime.getHours() + maxBorrowDays);
                    }
                    const selectedReturnTime = new Date(`${requestDetails.expected_return_date}T${requestDetails.expected_return_time}`);
                    const diffMs = selectedReturnTime - now;
                    const diffHours = diffMs / (1000 * 60 * 60);
                    
                    // ตรวจสอบว่าเวลาคืนมากกว่าเวลายืมหรือไม่
                    const isValidTime = diffHours > 0;
                    
                    const isWithinLimit = isValidTime && (penaltyType === 'day' 
                      ? Math.ceil(diffHours / 24) <= maxBorrowDays
                      : diffHours <= maxBorrowDays);
                    
                    // ถ้าเวลาไม่ถูกต้อง แสดงข้อความเตือน
                    if (!isValidTime) {
                      return (
                        <div className="bg-orange-50 border-2 border-orange-300 rounded-lg px-2 sm:px-4 py-2 sm:py-3">
                          <div className="flex items-start gap-2">
                            <FiAlertCircle className="text-orange-600 w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="text-orange-800 font-bold text-xs sm:text-sm leading-tight">
                                ⚠️ เวลาคืนไม่ถูกต้อง
                              </div>
                              <div className="text-orange-700 text-[10px] sm:text-xs mt-1 leading-tight">
                                วันและเวลาที่คืนต้องมากกว่าเวลาปัจจุบัน ({now.toLocaleString('th-TH', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })} น.)
                              </div>
                              {penaltyType === 'hour' && (
                                <div className="text-orange-600 text-[10px] sm:text-xs mt-1.5 leading-tight bg-orange-100 px-2 py-1 rounded">
                                  � ค่าปรับ: <strong>{penaltyCredit} เครดิต/ชม.</strong> ที่เกิน
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    }
                    
                    return (
                      <div className={`border-2 rounded-lg px-2 sm:px-4 py-1.5 sm:py-2.5 ${
                        isWithinLimit 
                          ? 'bg-blue-50 border-blue-300' 
                          : 'bg-red-50 border-red-300'
                      }`}>
                        <div className="flex items-center gap-1 sm:gap-2">
                          <FiClock className={`flex-shrink-0 w-3 h-3 sm:w-4 sm:h-4 ${
                            isWithinLimit ? 'text-blue-600' : 'text-red-600'
                          }`} />
                          <div className="flex-1 min-w-0">
                            <div className={`font-semibold text-[11px] sm:text-base leading-tight ${
                              isWithinLimit ? 'text-blue-800' : 'text-red-800'
                            }`}>
                              ต้องคืน: {new Date(`${requestDetails.expected_return_date}T${requestDetails.expected_return_time}`).toLocaleDateString('th-TH', {
                                day: 'numeric',
                                month: 'short',
                                year: '2-digit'
                              })} {requestDetails.expected_return_time} น.
                            </div>
                            {penaltyType === 'hour' && (
                              <div className={`text-[9px] sm:text-xs mt-0.5 leading-tight ${
                                isWithinLimit ? 'text-gray-600' : 'text-red-600 font-medium'
                              }`}>
                                {isWithinLimit 
                                  ? `⏱️ ยืม ${diffHours.toFixed(1)} ชม. (สูงสุด ${maxBorrowDays} ชม.)`
                                  : `⚠️ เกินกำหนด! สามารถยืมได้สูงสุด ${maxBorrowDays} ชั่วโมงเท่านั้น`
                                }
                              </div>
                            )}
                            {penaltyType === 'hour' && isWithinLimit && (
                              <div className="text-[9px] sm:text-xs text-orange-600 font-medium mt-1 leading-tight bg-orange-50 px-2 py-1 rounded border border-orange-200">
                                💰 ถ้าคืนช้า: โดนหัก <strong>{penaltyCredit} เครดิต/ชม.</strong> ที่เกิน
                              </div>
                            )}
                            {penaltyType === 'day' && (
                              <div className="text-[9px] sm:text-xs mt-0.5 leading-tight">
                                <div className="text-gray-600">
                                  💡 ค่าปรับคิดแบบ Hybrid (วัน + ชม.)
                                </div>
                                <div className="text-orange-600 font-medium mt-1 bg-orange-50 px-2 py-1 rounded border border-orange-200">
                                  💰 ถ้าคืนช้า: โดนหัก <strong>{penaltyCredit * 24} เครดิต/วัน</strong> + <strong>{penaltyCredit} เครดิต/ชม.</strong> ที่เกิน
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      สถานที่ใช้งาน <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={requestDetails.location}
                      onChange={(e) => setRequestDetails({ ...requestDetails, location: e.target.value, custom_location: '' })}
                      className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    >
                      <option value="">เลือกสถานที่</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 1">ใช้ภายในอาคารห้องสมุด - ชั้น 1</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 2">ใช้ภายในอาคารห้องสมุด - ชั้น 2</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 3">ใช้ภายในอาคารห้องสมุด - ชั้น 3</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 4">ใช้ภายในอาคารห้องสมุด - ชั้น 4</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 5">ใช้ภายในอาคารห้องสมุด - ชั้น 5</option>
                      <option value="ใช้ภายในอาคารห้องสมุด - ชั้น 6">ใช้ภายในอาคารห้องสมุด - ชั้น 6</option>
                      <option value="ห้องประชุม">ห้องประชุม</option>
                      <option value="ห้องเรียน">ห้องเรียน</option>
                      <option value="ห้อง Lab">ห้อง Lab</option>
                      <option value="ห้องปฏิบัติการคอมพิวเตอร์">ห้องปฏิบัติการคอมพิวเตอร์</option>
                      <option value="นอกสถานที่">นอกสถานที่/อื่นๆ</option>
                    </select>
                    {requestDetails.location === 'นอกสถานที่' && (
                      <input
                        type="text"
                        value={requestDetails.custom_location || ''}
                        onChange={e => setRequestDetails({ ...requestDetails, custom_location: e.target.value })}
                        className="mt-2 w-full p-2 text-sm border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="กรุณาระบุสถานที่นอกสถานที่/อื่นๆ (เช่น คณะวิศวกรรมศาสตร์, หอพัก, สนามหน้ามหาวิทยาลัย)"
                        required
                      />
                    )}
                  </div>

                  <button
                    onClick={submitBorrowRequest}
                    disabled={loading || !requestDetails.purpose || !requestDetails.expected_return_date || !requestDetails.location}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-2 px-4 text-sm rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-400 disabled:cursor-not-allowed flex items-center justify-center transition-all"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white mr-2"></div>
                        กำลังส่ง...
                      </>
                    ) : (
                      <>
                        <FiSend className="w-3.5 h-3.5 mr-2" />
                        ส่งคำขอ
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Current Requests */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                  <FiClock className="mr-2" />
                  คำขอยืมของฉัน
                </h3>
                {borrowRequests.length > 3 && !showAllRequests && (
                  <button
                    onClick={() => setShowAllRequests(true)}
                    className="text-sm text-green-600 hover:text-green-800 font-medium flex items-center"
                  >
                    ดูทั้งหมด ({borrowRequests.length})
                    <FiChevronRight className="ml-1 w-4 h-4" />
                  </button>
                )}
                {showAllRequests && borrowRequests.length > 3 && (
                  <button
                    onClick={() => setShowAllRequests(false)}
                    className="text-sm text-gray-600 hover:text-gray-800 font-medium"
                  >
                    ย่อลง
                  </button>
                )}
              </div>
            </div>
            <div className="p-6 max-h-96 overflow-y-auto">
              {borrowRequests.length === 0 ? (
                <div className="text-center py-6">
                  <FiClock className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-xs text-gray-500">ยังไม่มีคำขอ</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {(showAllRequests ? borrowRequests : borrowRequests.slice(0, 3)).map((request) => (
                    <div key={request.id} className="border border-gray-200 rounded-lg p-3 hover:border-blue-300 transition-colors">
                      <div className="flex items-center justify-between mb-1.5">
                        <h4 className="font-medium text-gray-900 text-xs truncate flex-1">{request.equipment_name}</h4>
                        <span className={`px-1.5 py-0.5 rounded text-xs font-medium flex-shrink-0 ml-2 ${
                          request.status === 'Pending' ? 'bg-yellow-100 text-yellow-700' :
                          request.status === 'Approved' ? 'bg-green-100 text-green-700' :
                          request.status === 'Borrowed' ? 'bg-blue-100 text-blue-700' :
                          (request.status === 'Returned' || request.status === 'Completed' || request.is_returned === 1) ? 'bg-gray-100 text-gray-700' :
                          request.status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {request.status === 'Pending' ? 'รออนุมัติ' :
                           request.status === 'Approved' ? 'อนุมัติ' :
                           request.status === 'Borrowed' ? 'ยืมอยู่' :
                           (request.status === 'Returned' || request.status === 'Completed' || request.is_returned === 1) ? 'คืนแล้ว' :
                           request.status === 'Cancelled' ? 'ยกเลิก' : request.status}
                        </span>
                      </div>
                      <div className="text-xs text-gray-600 space-y-0.5">
                        <p>📅 {new Date(request.request_date || request.borrow_date || request.created_at).toLocaleString('th-TH', { 
                          year: 'numeric', 
                          month: 'short', 
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })} → {new Date(request.expected_return_date).toLocaleDateString('th-TH', {
                          year: 'numeric',
                          month: 'short', 
                          day: 'numeric'
                        })}</p>
                        <p>📦 {request.quantity || request.quantity_borrowed} ชิ้น | 📝 {request.purpose}</p>
                        {request.location && <p>📍 {request.location}</p>}
                      </div>
                      
                      {request.status === 'Pending' && (
                        <div className="mt-2 pt-2 border-t border-gray-200">
                          <button
                            onClick={() => handleCancelRequest(request.id)}
                            disabled={loading}
                            className="text-red-600 hover:text-red-800 text-xs font-medium disabled:opacity-50"
                          >
                            ❌ ยกเลิก
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Equipment Items Modal */}
        {showItemsModal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            // ปิด modal เมื่อคลิกที่ backdrop
            if (e.target === e.currentTarget) {
              setShowItemsModal(false);
              setSelectedEquipmentForItems(null);
              setEquipmentItems([]);
            }
          }}
        >
          <div className="bg-white rounded-xl sm:rounded-xl shadow-2xl w-full max-w-full sm:max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between">
              <div className="flex items-center space-x-2 flex-1 min-w-0">
                <FiPackage className="w-4 h-4 sm:w-5 sm:h-5 text-white flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    {selectedEquipmentForItems?.equipment_name}
                  </h3>
                  <p className="text-blue-100 text-xs truncate">
                    รุ่น: {selectedEquipmentForItems?.model} | {selectedEquipmentForItems?.credit} เครดิต/ชิ้น
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowItemsModal(false);
                  setSelectedEquipmentForItems(null);
                  setEquipmentItems([]);
                }}
                className="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-2 transition-all"
              >
                <FiXCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              {loadingItems ? (
                <div className="py-12 text-center">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                  <p className="mt-3 text-gray-600">กำลังโหลดข้อมูล...</p>
                </div>
              ) : equipmentItems.length === 0 ? (
                <div className="py-12 text-center">
                  <FiAlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">ไม่มีรายการอุปกรณ์</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-gray-600">
                      พบ <span className="font-semibold text-green-600">{equipmentItems.filter(i => i.status === 'Available').length}</span> รายการที่พร้อมให้ยืม / <span className="font-semibold text-gray-600">{equipmentItems.length}</span> รายการทั้งหมด
                    </p>
                  </div>

                  {equipmentItems.map((item) => {
                    const isSelected = selectedItems.some(selected => selected.item_id === item.item_id);
                    const statusInfo = translateStatus(item.status);
                    
                    // ตรวจสอบว่าอุปกรณ์ชิ้นนี้มีรายการรออนุมัติอยู่หรือไม่ (ตรวจสอบเป็นรายชิ้น)
                    const hasPendingRequest = borrowRequests.some(request => {
                      if (request.status !== 'Pending') return false;
                      // ตรวจสอบว่า item_id นี้อยู่ใน borrowed_items ของ request นี้หรือไม่
                      return request.borrowed_items && request.borrowed_items.some(
                        borrowedItem => borrowedItem.item_id === item.item_id
                      );
                    });
                    
                    const isAvailable = item.status === 'Available' && !hasPendingRequest;
                    
                    return (
                      <div
                        key={item.item_id}
                        className={`border rounded-lg p-3 transition-all ${
                          isSelected 
                            ? 'border-green-500 bg-green-50' 
                            : !isAvailable
                            ? 'border-gray-300 bg-gray-50 opacity-70'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-1.5 mb-1.5 flex-wrap">
                              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-semibold flex items-center">
                                <FiHash className="w-3 h-3 mr-0.5" />
                                {item.serial_number || item.item_id}
                              </span>
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                item.status === 'Available' ? 'bg-green-100 text-green-700' :
                                item.status === 'Borrowed' ? 'bg-yellow-100 text-yellow-700' :
                                item.status === 'Maintenance' || item.status === 'Repairing' ? 'bg-blue-100 text-blue-700' :
                                item.status === 'Damaged' ? 'bg-red-100 text-red-700' :
                                item.status === 'Lost' ? 'bg-gray-100 text-gray-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {statusInfo.text}
                              </span>
                              {isSelected && (
                                <span className="bg-green-500 text-white px-2 py-0.5 rounded text-xs font-medium">
                                  ✓ เลือกแล้ว
                                </span>
                              )}
                              {hasPendingRequest && !isSelected && (
                                <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-medium">
                                  🕒 มีรายการรออนุมัติ
                                </span>
                              )}
                              {!isAvailable && !hasPendingRequest && !isSelected && (
                                <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs font-medium">
                                  ไม่สามารถเลือกได้
                                </span>
                              )}
                            </div>
                            
                            <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                              {item.item_code && (
                                <div className="truncate">
                                  <span className="text-gray-500">รหัส:</span>{' '}
                                  <span className="font-medium">{item.item_code}</span>
                                </div>
                              )}
                              {item.location && (
                                <div className="truncate">
                                  <span className="text-gray-500">📍</span>{' '}
                                  <span className="font-medium">{item.location}</span>
                                </div>
                              )}
                              {item.purchase_date && (
                                <div className="truncate">
                                  <span className="text-gray-500">📅</span>{' '}
                                  <span className="font-medium">
                                    {new Date(item.purchase_date).toLocaleDateString('th-TH', { year: '2-digit', month: '2-digit', day: '2-digit' })}
                                  </span>
                                </div>
                              )}
                            </div>
                            
                            {item.notes && (
                              <div className="mt-1.5 text-xs text-gray-600 truncate">
                                <span className="text-gray-500">📝 หมายเหตุ:</span>{' '}
                                <span>{item.notes}</span>
                              </div>
                            )}
                          </div>
                          
                          <div className="ml-2 flex-shrink-0">
                            <button
                              onClick={() => addItemToCart(item)}
                              disabled={isSelected || !isAvailable}
                              className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-all ${
                                isSelected || !isAvailable
                                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                  : 'bg-gradient-to-r from-green-600 to-emerald-600 text-white hover:from-green-700 hover:to-emerald-700'
                              }`}
                            >
                              {isSelected ? '✓ เลือกแล้ว' : 
                               hasPendingRequest ? '🕒 รออนุมัติ' : 
                               !isAvailable ? 'ล็อค' : 'เลือก'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-gray-50 px-4 py-2.5 border-t border-gray-200 flex justify-between items-center">
              <div className="text-xs text-gray-600">
                เลือกแล้ว {selectedItems.filter(item => 
                  item.equipment_id === selectedEquipmentForItems?.equipment_id
                ).length} รายการ
              </div>
              <button
                onClick={() => {
                  setShowItemsModal(false);
                  setSelectedEquipmentForItems(null);
                  setEquipmentItems([]);
                }}
                className="px-4 py-1.5 text-xs bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-all font-medium"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default BorrowEquipment;
