import ExecutiveDashboard from './ExecutiveDashboard';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  PlusCircle,
  Check,
  X,
  Camera,
  Download,
  ToggleLeft,
  ToggleRight,
  Search,
  Filter,
  Sparkles,
  Layers,
  Copy,
  Users,
  Lock,
  LogOut,
  ShieldCheck,
  LogIn,
  PowerOff,
  RotateCcw,
  ChevronDown,
  Bell,
  Trash2,
  Calendar
} from 'lucide-react';

import html2pdf from 'html2pdf.js';

const GOOGLE_SHEETS_API_URL = "https://script.google.com/macros/s/AKfycbzCUr7rdM-mOJ0xw9llzwPhO3aszIvC_FtJLNZ1ebWWoUUQ3qltPFTmrfHAJuZQsu1iWA/exec";
// const GOOGLE_SHEETS_API_URL = "https://script.google.com/macros/s/AKfycbw4TjRo7LUAIA-SoFsfn1_ItXtp99OelzZC9ejES-zxwuVnV4uDZuSLP9LcHFPHvyjW/exec";

// Salesperson Phone Directory Lookup
const SALESPERSON_NUMBERS = {
  'Sohil': '9999629792',
  'Mohit': '9217714556',
  'Hema': '7042136377',
  'Akansha': '7042109377',
  'Yogita': '9217403201',
  'Deepika': '9217403202',
  'Ziya': '8368582277'
};

const ORDER_DEPARTMENT_NUMBER = '9217403206'; // Amardeep & Gautam

// Jewellery Items Dropdown List
const JEWELLERY_ITEMS_LIST = [
  'BANGLES',
  'BRACELET',
  'CHAIN',
  'GOLD SET',
  'NECKLACE',
  'NOSE PIN',
  'PENDANT',
  'RING',
  'STONE MALA',
  'TIMANIYA',
  'TOPS',
  'TEEKA'
];

// Proper Case text helper function
const toProperCase = (str) => {
  if (!str || typeof str !== 'string') return str;
  return str.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
};

// Normalize text for strict 5-field matching (treats empty and 'NA' consistently)
const normField = (val) => {
  const s = String(val ?? '').trim().toUpperCase();
  return s === 'NA' || s === 'N/A' || s === '-' ? '' : s;
};

// Normalize phone numbers to last 10 digits (or empty if NA)
const normPhone = (val) => {
  const clean = normField(val);
  if (!clean) return '';
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

// Extract the maximum numeric value from a single weight or a range (e.g., "12-15g", "10 to 12.5", "14/16")
const extractMaxGoldWeight = (rawVal) => {
  if (rawVal === null || rawVal === undefined) return 0;
  const str = String(rawVal).trim();
  if (!str) return 0;
  const matches = str.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 0;
  const numbers = matches.map(Number).filter((n) => !isNaN(n));
  return numbers.length > 0 ? Math.max(...numbers) : 0;
};

// Helper to check if orderType is AS IT IS (HM PENDING) NO CHANGE
const isAsItIsHmPendingType = (orderType) => {
  return String(orderType || '').trim().toUpperCase() === 'AS IT IS (HM PENDING) NO CHANGE';
};

// Extract Google Drive File ID from any Drive link format
const extractDriveFileId = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl.includes('/file/d/')) {
    return rawUrl.split('/file/d/')[1]?.split('/')[0]?.split('?')[0] || '';
  }
  if (rawUrl.includes('id=')) {
    return rawUrl.split('id=')[1]?.split('&')[0] || '';
  }
  if (rawUrl.includes('/d/')) {
    return rawUrl.split('/d/')[1]?.split('/')[0]?.split('?')[0] || '';
  }
  return '';
};

// Reliable Google Drive Image Component with Automatic Fallbacks
const DriveImage = ({ order, size = 'w200', alt = '', className = '', onClick, placeholderText = 'Product' }) => {
  const [fallbackStep, setFallbackStep] = useState(0);

  const rawUrl = order?.imagePreviewLocal || order?.productImageLink || '';
  const fileId = extractDriveFileId(rawUrl);

  useEffect(() => {
    setFallbackStep(0);
  }, [rawUrl]);

  const getSrc = () => {
    if (!rawUrl) return '';
    if (
      rawUrl.startsWith('data:image') ||
      rawUrl.startsWith('blob:') ||
      (!rawUrl.includes('drive.google.com') && !rawUrl.includes('googleusercontent.com') && rawUrl.startsWith('http'))
    ) {
      return rawUrl;
    }

    if (!fileId) return rawUrl;

    if (fallbackStep === 0) return `https://lh3.googleusercontent.com/d/${fileId}=${size}`;
    if (fallbackStep === 1) return `https://drive.google.com/thumbnail?id=${fileId}&sz=${size}`;
    if (fallbackStep === 2) return `https://drive.google.com/uc?export=view&id=${fileId}`;
    return '';
  };

  const src = getSrc();

  if (!src) {
    return (
      <div className={`bg-[#212530] flex items-center justify-center border border-slate-700/60 text-slate-500 text-[10px] font-semibold shrink-0 ${className}`}>
        {placeholderText}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onClick={onClick}
      onError={() => {
        if (fileId && fallbackStep < 3) {
          setFallbackStep((prev) => prev + 1);
        }
      }}
      className={className}
    />
  );
};

export default function App() {
  const [showNewBI, setShowNewBI] = useState(false);
  const [activeTab, setActiveTab] = useState('orders');
  const [hedgingPeriod, setHedgingPeriod] = useState('DAILY'); // 'DAILY' | 'WEEKLY' | 'MONTHLY'
  const [hedgingCustomDate, setHedgingCustomDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [karigarSubTab, setKarigarSubTab] = useState('Amardeep');
  const [karigarSearchQuery, setKarigarSearchQuery] = useState('');
  const [selectedKarigarTagFilter, setSelectedKarigarTagFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('CURRENT');
  
  const [karigarTimelineTab, setKarigarTimelineTab] = useState('ALL');
  const [previewImage, setPreviewImage] = useState(null);
  
  // Audit Tab Search State
  const [auditSearchSheetNo, setAuditSearchSheetNo] = useState('');

  // Reminders state synced from Google Sheets (Reminders tab)
  const [reminders, setReminders] = useState([]);
  const [showAddReminderModal, setShowAddReminderModal] = useState(false);
  const [reminderTitleInput, setReminderTitleInput] = useState('');
  const [reminderDateInput, setReminderDateInput] = useState('');
  const [reminderTargetExec, setReminderTargetExec] = useState('Amardeep');
  const [reminderSetByInput, setReminderSetByInput] = useState('Sohil');

  // Advanced Export Modal States (Orders Tab)
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const [exportSalesperson, setExportSalesperson] = useState('ALL');
  const [exportExecutive, setExportExecutive] = useState('ALL');
  const [exportStatus, setExportStatus] = useState('ALL');

  // Advanced Export Modal States (Dashboard Master List)
  const [showMasterExportModal, setShowMasterExportModal] = useState(false);
  const [masterExportStartDate, setMasterExportStartDate] = useState('');
  const [masterExportEndDate, setMasterExportEndDate] = useState('');
  const [masterExportSalesperson, setMasterExportSalesperson] = useState('ALL');
  const [masterExportExecutive, setMasterExportExecutive] = useState('ALL');
  const [masterExportStatus, setMasterExportStatus] = useState('ALL');
  
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('namah_logged_in') === 'true';
  });
  const [currentUserRole, setCurrentUserRole] = useState(() => {
    return localStorage.getItem('namah_user_role') || 'Guest';
  });
  const [currentUserPortal, setCurrentUserPortal] = useState(() => {
    return localStorage.getItem('namah_user_portal') || 'GUEST';
  });
  const [currentUserName, setCurrentUserName] = useState(() => {
    return localStorage.getItem('namah_user_name') || 'Guest Viewer';
  });

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginRoleCategory, setLoginRoleCategory] = useState('ADMIN'); // 'ADMIN' | 'ORDER_PERSON' | 'SALESPERSON'
  const [loginNameInput, setLoginNameInput] = useState('Admin');
  const [loginPinInput, setLoginPinInput] = useState('');

  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem('namah_local_orders');
    return saved ? JSON.parse(saved) : [];
  });

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [crmSearchQuery, setCrmSearchQuery] = useState('');

  const [filterSalesperson, setFilterSalesperson] = useState('ALL');
  const [filterExecutive, setFilterExecutive] = useState('ALL');
  const [filterWorkType, setFilterWorkType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // OFF Orders specific Filters State
  const [offOrdersExecutiveFilter, setOffOrdersExecutiveFilter] = useState('ALL');
  const [offOrdersSalesFilter, setOffOrdersSalesFilter] = useState('ALL');

  // Dashboard specific local cross-filtering states
  const [dashboardSalesFilter, setDashboardSalesFilter] = useState('ALL');
  const [dashboardExecFilter, setDashboardExecFilter] = useState('ALL');
  const [dashboardStatusFilter, setDashboardStatusFilter] = useState('ALL');
  const [dashboardStartDate, setDashboardStartDate] = useState('');
  const [dashboardEndDate, setDashboardEndDate] = useState('');

  const [selectedOrderForKarigar, setSelectedOrderForKarigar] = useState(null);
  const [whatsappModalData, setWhatsappModalData] = useState(null);
  const [selectedCustomerCRM, setSelectedCustomerCRM] = useState(null);

  // Success popup after submitting an item
  const [submittedOrderSuccessModal, setSubmittedOrderSuccessModal] = useState(false);
  const [lastSubmittedOrderData, setLastSubmittedOrderData] = useState(null);

  const [formData, setFormData] = useState({
    customerName: '',
    contactNumber: '',
    orderType: '',
    orderSheetNo: '',
    salesPerson: '',
    jewelleryItem: '',
    otherJewelleryItem: '',
    tagNumber: '',
    productImageLink: '',
    imageBase64: '',
    imagePreviewLocal: '',
    goldWeight: '',
    diamondWeight: '',
    colorTone: '',
    colorStone: '',
    size: '',
    purity: '',
    goldRate: '',
    advanceAmount: '',
    orderDescription: '',
    orderTakenDate: new Date().toISOString().split('T')[0],
    deliveryDate: '',
    orderPerson: '',
    specialRemarks: ''
  });

  // Custom Searchable Dropdown state for Jewellery Item
  const [jewelleryDropdownOpen, setJewelleryDropdownOpen] = useState(false);
  const [jewellerySearchText, setJewellerySearchText] = useState('');
  const jewelleryDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (jewelleryDropdownRef.current && !jewelleryDropdownRef.current.contains(event.target)) {
        setJewelleryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredJewelleryOptions = useMemo(() => {
    if (!jewellerySearchText.trim()) return JEWELLERY_ITEMS_LIST;
    return JEWELLERY_ITEMS_LIST.filter(item => 
      item.toLowerCase().includes(jewellerySearchText.toLowerCase())
    );
  }, [jewellerySearchText]);

  const extractDateOnly = (dateStr) => {
    if (!dateStr) return 'N/A';
    const val = String(dateStr).trim();
    if (val.includes('Oct') || val.includes('Jan') || val.includes('Feb') || val.includes('Mar') || val.includes('Apr') || val.includes('May') || val.includes('Jun') || val.includes('Jul') || val.includes('Aug') || val.includes('Sep') || val.includes('Nov') || val.includes('Dec')) {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) {
        const year = parsed.getFullYear();
        const month = String(parsed.getMonth() + 1).padStart(2, '0');
        const day = String(parsed.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
    }
    if (val.includes('T')) return val.split('T')[0];
    if (val.includes(' ')) return val.split(' ')[0];
    return val;
  };

  const formatDDMM = (dateStr) => {
    const clean = extractDateOnly(dateStr);
    if (!clean || clean === 'N/A') return 'N/A';
    const parts = clean.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return clean;
  };

  const formatDriveUrl = (order, size = 'w200') => {
    if (order?.imagePreviewLocal) return order.imagePreviewLocal;

    const rawUrl = order?.productImageLink || '';
    if (!rawUrl || typeof rawUrl !== 'string') return '';

    if (rawUrl.startsWith('data:image') || rawUrl.startsWith('blob:')) return rawUrl;
    if (!rawUrl.includes('drive.google.com') && !rawUrl.includes('googleusercontent.com') && rawUrl.startsWith('http')) {
      return rawUrl;
    }

    const fileId = extractDriveFileId(rawUrl);
    if (fileId) {
      return `https://lh3.googleusercontent.com/d/${fileId}=${size}`;
    }
    return rawUrl;
  };

  // Strictly match an order using all 5 fields:
  // Order Sheet, Customer Name, Contact Number, Tag Number, and Jewellery Item
  const isSameOrderRow = (a, b) => {
    if (!a || !b) return false;

    // 1. Exact rowIndex match if both objects come from Google Sheets
    if (a.rowIndex && b.rowIndex && Number(a.rowIndex) === Number(b.rowIndex)) {
      return true;
    }

    const sheetA = normField(a.orderSheetNo);
    const sheetB = normField(b.orderSheetNo);
    if (!sheetA || sheetA !== sheetB) return false;

    const custA = normField(a.customerName);
    const custB = normField(b.customerName);
    const sameCust = custA === custB;

    const phoneA = normPhone(a.contactNumber);
    const phoneB = normPhone(b.contactNumber);
    const samePhone = !phoneA || !phoneB ? phoneA === phoneB : phoneA === phoneB;

    const tagA = normField(a.tagNumber);
    const tagB = normField(b.tagNumber);
    const sameTag = tagA === tagB;

    const itemA = normField(a.jewelleryItem);
    const itemB = normField(b.jewelleryItem);
    const sameItem = itemA === itemB;

    // Full 5-field match
    if (sameCust && samePhone && sameTag && sameItem) {
      return true;
    }

    // Safe fallback if one side omitted contactNumber when both have sheet + customer + tag + item
    if (sameCust && sameTag && sameItem && (!phoneA || !phoneB)) {
      return true;
    }

    return false;
  };

  const fetchOrdersFromSheet = async () => {
    setLoading(true);
    try {
      // Cache-busting timestamp prevents mobile browsers from serving stale status responses
      const separator = GOOGLE_SHEETS_API_URL.includes('?') ? '&' : '?';
      const response = await fetch(`${GOOGLE_SHEETS_API_URL}${separator}t=${Date.now()}`);
      const data = await response.json();

      if (Array.isArray(data)) {
        setOrders(prevOrders => {
          const merged = data.map((serverOrder, index) => {
            const localMatch = prevOrders.find(o => isSameOrderRow(o, serverOrder));
            const rawColorStone = serverOrder.colorStone || serverOrder['Color Stone'] || serverOrder.colorstone || localMatch?.colorStone || '';
            const rawAdvance = serverOrder.advanceAmount || serverOrder['Advance Amount'] || serverOrder.advance || localMatch?.advanceAmount || '';
            const rawGoldRate = serverOrder.goldRate || serverOrder['Gold Rate'] || serverOrder['Gold Rate 24KT'] || localMatch?.goldRate || '';

            const serverInitialGold =
              serverOrder.initialGoldWeight ||
              serverOrder['Initial Gold Weight'] ||
              serverOrder['Order Gold Weight'] ||
              serverOrder['Form Gold Weight'] ||
              '';

            const resolvedInitialGoldWeight =
              serverInitialGold ||
              localMatch?.initialGoldWeight ||
              serverOrder.goldWeight ||
              serverOrder['Gold Weight(g)'] ||
              '';

            const resolvedOrderType = serverOrder.orderType || localMatch?.orderType || '';
            const rawStatus = String(
              serverOrder.productStatus || serverOrder['Product Status'] || ''
            ).trim();
            const lowerStatus = rawStatus.toLowerCase();
            let normalizedStatus = rawStatus;

            // Respect the actual sheet status first; only default HM Pending orders when blank
            if (lowerStatus === 'delivered') {
              normalizedStatus = 'Delivered';
            } else if (lowerStatus === 'packed') {
              normalizedStatus = 'Packed';
            } else if (lowerStatus.includes('bill pending')) {
              normalizedStatus = 'Ready but bill pending';
            } else if (lowerStatus.includes('process')) {
              normalizedStatus = 'Under Process';
            } else if (isAsItIsHmPendingType(resolvedOrderType) && !rawStatus) {
              normalizedStatus = 'Ready but bill pending';
            }

            // Protect recent manual status changes for 20s so an overlapping sync doesn't revert them
            const isStatusLocked = localMatch?._statusLockedUntil && Date.now() < localMatch._statusLockedUntil;
            if (isStatusLocked && localMatch.productStatus) {
              normalizedStatus = localMatch.productStatus;
            }

            // Ignore invalid/error Drive links from server if local preview still exists
            const cleanServerLink =
              serverOrder.productImageLink && !String(serverOrder.productImageLink).startsWith('UPLOAD_ERROR')
                ? serverOrder.productImageLink
                : '';

            return {
              ...serverOrder,
              initialGoldWeight: resolvedInitialGoldWeight,
              productStatus: normalizedStatus,
              orderStatus: serverOrder.orderStatus || serverOrder['Order Status'] || localMatch?.orderStatus || '',
              customerName: toProperCase(serverOrder.customerName),
              jewelleryItem: toProperCase(serverOrder.jewelleryItem),
              karigarName: toProperCase(serverOrder.karigarName),
              colorTone: toProperCase(serverOrder.colorTone),
              colorStone: toProperCase(String(rawColorStone)),
              goldRate: rawGoldRate,
              advanceAmount: rawAdvance,
              orderDescription: toProperCase(serverOrder.orderDescription),
              dailyRemarks: serverOrder.dailyRemarks || '',
              imagePreviewLocal: localMatch?.imagePreviewLocal || serverOrder.imagePreviewLocal,
              imageBase64: localMatch?.imageBase64 || serverOrder.imageBase64,
              productImageLink: localMatch?.imagePreviewLocal || localMatch?.imageBase64 || cleanServerLink,
              isOn: serverOrder.isOn,
              _fetchIndex: index,
              _localTimestamp: localMatch?._localTimestamp || 0,
              _statusLockedUntil: isStatusLocked ? localMatch._statusLockedUntil : 0
            };
          });

          // Preserve brand-new optimistic orders submitted within the last 20s that haven't appeared in Sheet yet
          const pendingLocalOrders = prevOrders.filter(
            localOrd =>
              localOrd._localTimestamp &&
              Date.now() - localOrd._localTimestamp < 20000 &&
              !merged.some(m => isSameOrderRow(m, localOrd))
          );

          return [...pendingLocalOrders, ...merged];
        });
      }
    } catch (error) {
      console.error("Error fetching from Google Sheets:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRemindersFromSheet = async () => {
    try {
      const response = await fetch(`${GOOGLE_SHEETS_API_URL}?action=getReminders`);
      const data = await response.json();
      if (Array.isArray(data)) {
        setReminders(data);
      }
    } catch (err) {
      console.error("Error fetching reminders:", err);
    }
  };

  useEffect(() => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchOrdersFromSheet();
    fetchRemindersFromSheet();
    const interval = setInterval(() => {
      fetchOrdersFromSheet();
      fetchRemindersFromSheet();
    }, 60000);
    return () => clearInterval(interval);
  }, [isLoggedIn]);

  useEffect(() => {
    try {
      const lightOrders = orders.map(o => ({
        ...o,
        imageBase64: undefined,
        imagePreviewLocal: undefined
      }));
      localStorage.setItem('namah_local_orders', JSON.stringify(lightOrders));
    } catch (error) {
      console.error("Local storage quota exceeded:", error);
    }
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('namah_logged_in', isLoggedIn);
    localStorage.setItem('namah_user_role', currentUserRole);
    localStorage.setItem('namah_user_portal', currentUserPortal);
    localStorage.setItem('namah_user_name', currentUserName);
  }, [isLoggedIn, currentUserRole, currentUserPortal, currentUserName]);

  // 3-Tier Access Flags
  const isAdminUser = isLoggedIn && (currentUserPortal === 'ADMIN' || currentUserRole === 'Admin');
  const isOrderPerson = isLoggedIn && (currentUserPortal === 'ORDER_PERSON' || currentUserRole === 'Order Processing');
  const isSalesPerson = isLoggedIn && (currentUserPortal === 'SALESPERSON' || currentUserRole === 'Salesperson');

  // Admin & Order Person can assign karigars, toggle ON/OFF, and update statuses
  const isAuthorizedToEdit = isAdminUser || isOrderPerson;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = new URLSearchParams();
      payload.append('action', 'verifyLogin');
      payload.append('user', loginNameInput);
      payload.append('pin', loginPinInput);

      const response = await fetch(GOOGLE_SHEETS_API_URL, {
        method: "POST",
        body: payload
      });
      const result = await response.json();

      if (result.success) {
        setCurrentUserRole(result.role);
        setCurrentUserPortal(result.portal);
        setCurrentUserName(result.name || loginNameInput);
        setIsLoggedIn(true);
        setShowLoginModal(false);
        setLoginPinInput('');

        // Redirect Salesperson directly to Orders tab
        if (result.portal === 'SALESPERSON') {
          setActiveTab('orders');
        }
      } else {
        alert("❌ Incorrect PIN or Username!");
      }
    } catch (err) {
      console.error("Login verification failed:", err);
      alert("⚠️ Network error during login. Please try again.");
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setOrders([]);
    setReminders([]);
    setCurrentUserRole('Guest');
    setCurrentUserPortal('GUEST');
    setCurrentUserName('Guest Viewer');
    setActiveTab('orders');
    localStorage.removeItem('namah_logged_in');
    localStorage.removeItem('namah_user_role');
    localStorage.removeItem('namah_user_portal');
    localStorage.removeItem('namah_user_name');
    localStorage.removeItem('namah_local_orders');
  };

  const handleImageCapture = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const MAX_SIZE = 1200;
      let width = img.width;
      let height = img.height;

      if (width > height && width > MAX_SIZE) {
        height = Math.round((height * MAX_SIZE) / width);
        width = MAX_SIZE;
      } else if (height > MAX_SIZE) {
        width = Math.round((width * MAX_SIZE) / height);
        height = MAX_SIZE;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);

      setFormData(prev => ({
        ...prev,
        imageBase64: compressedBase64,
        productImageLink: compressedBase64,
        imagePreviewLocal: localUrl
      }));
    };

    img.src = localUrl;
  };

  const handleCreateOrder = (e) => {
    e.preventDefault();

    const finalJewelleryItem = formData.jewelleryItem.includes('OTHER')
      ? formData.otherJewelleryItem.trim().toUpperCase()
      : formData.jewelleryItem.trim().toUpperCase();

    if (!finalJewelleryItem) {
      alert("⚠️ Jewellery Item Name is mandatory! Please select a jewellery item before saving.");
      setJewelleryDropdownOpen(true);
      return;
    }

    if (!formData.imageBase64 && !formData.imagePreviewLocal) {
      alert("⚠️ Product Photo is mandatory! Please capture or upload a photo before submitting.");
      return;
    }

    const isHmPending = isAsItIsHmPendingType(formData.orderType);
    const initialStatus = isHmPending ? 'Ready but bill pending' : '';
    const initialOrderStatus = isHmPending ? 'Ready but bill pending' : 'Need Update';
    const initialKarigar = isHmPending ? 'Ready Item / No Change' : '';

    const submissionData = {
      ...formData,
      initialGoldWeight: formData.goldWeight,
      jewelleryItem: finalJewelleryItem,
      productImageLink: formData.imageBase64 || formData.imagePreviewLocal || '',
      productStatus: initialStatus,
      orderStatus: initialOrderStatus,
      karigarName: initialKarigar,
      _localTimestamp: Date.now()
    };

    const optimisticNewOrder = {
      ...submissionData,
      isOn: isHmPending ? true : false,
      productStatus: initialStatus,
      orderStatus: initialOrderStatus,
      placingStatus: isHmPending,
      karigarName: initialKarigar,
      _fetchIndex: -999999,
    };

    setOrders(prev => {
      const updated = [optimisticNewOrder, ...prev];
      try {
        const lightOrders = updated.map(o => ({
          ...o,
          imageBase64: undefined,
          imagePreviewLocal: undefined,
          productImageLink: (o.productImageLink || '').startsWith('data:') ? '' : o.productImageLink
        }));
        localStorage.setItem('namah_local_orders', JSON.stringify(lightOrders));
      } catch (err) {}
      return updated;
    });

    setLastSubmittedOrderData({ ...submissionData, jewelleryItem: finalJewelleryItem });
    setSubmittedOrderSuccessModal(true);

    setTimeout(async () => {
      try {
        const payload = new URLSearchParams();
        Object.keys(submissionData).forEach(key => {
          if (
            key !== 'otherJewelleryItem' &&
            key !== '_localTimestamp' &&
            key !== 'imagePreviewLocal' &&
            key !== 'imageBase64'
          ) {
            payload.append(key, submissionData[key] || '');
          }
        });
        if (submissionData.imageBase64) {
          payload.set('productImageLink', submissionData.imageBase64);
        }

        const res = await fetch(GOOGLE_SHEETS_API_URL, {
          method: "POST",
          body: payload
        });

        if (!res.ok) {
          throw new Error(`Server responded with ${res.status}`);
        }

        setTimeout(fetchOrdersFromSheet, 4500);
      } catch (err) {
        console.error("Background sync error:", err);
        alert("⚠️ Order failed to sync with Google Sheets! Please check mobile internet and try again.");
      }
    }, 10);
  };

  const handleAddAnotherItemSameCustomer = () => {
    if (!lastSubmittedOrderData) return;
    
    setFormData(prev => ({
      ...prev,
      jewelleryItem: '',
      otherJewelleryItem: '',
      tagNumber: '',
      productImageLink: '',
      imageBase64: '',
      imagePreviewLocal: '',
      goldWeight: '',
      diamondWeight: '',
      colorTone: '',
      colorStone: '',
      size: '',
      purity: '',
      advanceAmount: '',
      orderDescription: '',
      specialRemarks: ''
    }));

    setSubmittedOrderSuccessModal(false);
    setActiveTab('new-order');
  };

  const handleFinishAddingItems = () => {
    setSubmittedOrderSuccessModal(false);
    setLastSubmittedOrderData(null);
    setActiveTab('orders');
    setFormData({
      customerName: '',
      contactNumber: '',
      orderType: '',
      orderSheetNo: '',
      salesPerson: '',
      jewelleryItem: '',
      otherJewelleryItem: '',
      tagNumber: '',
      productImageLink: '',
      imageBase64: '',
      imagePreviewLocal: '',
      goldWeight: '',
      diamondWeight: '',
      colorTone: '',
      colorStone: '',
      size: '',
      purity: '',
      goldRate: '',
      advanceAmount: '',
      orderDescription: '',
      orderTakenDate: new Date().toISOString().split('T')[0],
      deliveryDate: '',
      orderPerson: '',
      specialRemarks: ''
    });
  };

  const toggleOrderSwitch = async (targetOrder) => {
    if (!isAuthorizedToEdit) {
      alert("🔒 Access Restricted: Please login as Admin or Order Desk (Amardeep / Gautam) to modify orders.");
      return;
    }

    const isAssigned = targetOrder.karigarName || (targetOrder.productStatus && !targetOrder.productStatus.includes('Not Assign') && targetOrder.productStatus !== '');
    if (!isAssigned) {
      alert("🔒 Cannot turn ON: Order is not yet assigned to a Karigar.");
      return;
    }

    const newIsOn = !targetOrder.isOn;

    setOrders(prev => prev.map(o =>
      isSameOrderRow(o, targetOrder) ? { ...o, isOn: newIsOn } : o
    ));

    try {
      const payload = new URLSearchParams();
      payload.append('action', 'toggleOrder');
      payload.append('rowIndex', targetOrder.rowIndex || '');
      payload.append('orderSheetNo', targetOrder.orderSheetNo || '');
      payload.append('customerName', targetOrder.customerName || '');
      payload.append('contactNumber', targetOrder.contactNumber || '');
      payload.append('tagNumber', targetOrder.tagNumber || '');
      payload.append('jewelleryItem', targetOrder.jewelleryItem || '');
      payload.append('isOn', newIsOn ? 'ON' : 'OFF');

      await fetch(GOOGLE_SHEETS_API_URL, {
        method: "POST",
        body: payload
      });
    } catch (err) {
      console.error("Failed to sync toggle status:", err);
    }
  };

  const handleStatusChange = async (targetOrder, newStatus) => {
  if (newStatus.toLowerCase() === 'delivered' && !isAdminUser) {
    alert("🔒 Access Restricted: Only Admins can set status to Delivered.");
    return;
  }

  if (!isAuthorizedToEdit) {
    alert("🔒 Access Restricted: Please login as Admin or Order Desk to change product statuses.");
    return;
  }

  const previousStatus = targetOrder.productStatus;
  const updatedAt = Date.now();

  setOrders(prev => prev.map(o =>
    isSameOrderRow(o, targetOrder)
      ? { ...o, productStatus: newStatus, _statusLockedUntil: updatedAt + 20000 }
      : o
  ));

  try {
    const payload = new URLSearchParams();
    payload.append('action', 'updateStatus');
    payload.append('rowIndex', targetOrder.rowIndex || '');
    payload.append('orderSheetNo', targetOrder.orderSheetNo || '');
    payload.append('customerName', targetOrder.customerName || '');
    payload.append('contactNumber', targetOrder.contactNumber || '');
    payload.append('tagNumber', targetOrder.tagNumber || '');
    payload.append('jewelleryItem', targetOrder.jewelleryItem || '');
    payload.append('productStatus', newStatus);

    if (newStatus === 'Delivered') {
      payload.append('orderStatus', 'Delivered');
    } else if (newStatus === 'Ready but bill pending' && isAsItIsHmPendingType(targetOrder.orderType)) {
      payload.append('orderStatus', 'Ready but bill pending');
    }

    const res = await fetch(GOOGLE_SHEETS_API_URL, {
      method: "POST",
      body: payload
    });

    const text = await res.text();
    let result = {};
    try { result = JSON.parse(text); } catch (e) {}

    if (!res.ok || result.status === 'error') {
      throw new Error(result.message || `HTTP ${res.status}: ${text}`);
    }

    console.log("✅ Status updated in Sheet:", result);
  } catch (err) {
    console.error("Failed to update product status:", err);
    alert("⚠️ Status update failed: " + err.message);
    // Revert UI back to previous status if backend failed
    setOrders(prev => prev.map(o =>
      isSameOrderRow(o, targetOrder)
        ? { ...o, productStatus: previousStatus, _statusLockedUntil: 0 }
        : o
    ));
  }
};

    try {
  const payload = new URLSearchParams();
  payload.append('action', 'updateStatus');
  payload.append('rowIndex', targetOrder.rowIndex || '');
  payload.append('orderSheetNo', targetOrder.orderSheetNo || '');
  payload.append('customerName', targetOrder.customerName || '');
  payload.append('contactNumber', targetOrder.contactNumber || '');
  payload.append('tagNumber', targetOrder.tagNumber || '');
  payload.append('jewelleryItem', targetOrder.jewelleryItem || '');
  payload.append('productStatus', newStatus);
  // Sync Column V (Order Status) when Delivered or HM Pending
  if (newStatus === 'Delivered') {
    payload.append('orderStatus', 'Delivered');
  } else if (newStatus === 'Ready but bill pending' && isAsItIsHmPendingType(targetOrder.orderType)) {
    payload.append('orderStatus', 'Ready but bill pending');
  }

  await fetch(GOOGLE_SHEETS_API_URL, {
    method: "POST",
    body: payload
  });
} catch (err) {
  console.error("Failed to update product status:", err);
  alert("⚠️ Status failed to sync with Google Sheets. Please check your internet connection.");
}
  };

  const handleKarigarSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthorizedToEdit) {
      alert("🔒 Access Restricted: Please login as Admin or Order Desk to assign orders to karigars.");
      return;
    }

    const data = new FormData(e.target);
    const isHmPending = isAsItIsHmPendingType(selectedOrderForKarigar.orderType);
    const resolvedStatus = isHmPending ? 'Ready but bill pending' : 'Under Process';

    // Keep the original first-form gold weight intact for hedging calculations
    const preservedInitialGoldWeight =
      selectedOrderForKarigar.initialGoldWeight ||
      selectedOrderForKarigar.goldWeight ||
      selectedOrderForKarigar['Gold Weight(g)'] ||
      '';

    const updatedOrder = {
      ...selectedOrderForKarigar,
      initialGoldWeight: preservedInitialGoldWeight,
      karigarName: data.get('karigarName'),
      karigarDod: extractDateOnly(data.get('karigarDod')),
      'Gold Weight(g)': data.get('goldWeight'),
      goldWeight: data.get('goldWeight'),
      'Diamond Weight(ct)': data.get('diamondWeight'),
      diamondWeight: data.get('diamondWeight'),
      colorStone: data.get('colorStone'),
      colorTone: data.get('colorTone'),
      purity: data.get('purity'),
      size: data.get('size'),
      orderDescription: data.get('orderDescription'),
      alterationDetails: data.get('alterationDetails'),
      placingStatus: true,
      isOn: true,
      productStatus: resolvedStatus
    };

    setOrders(prev => prev.map(o =>
      isSameOrderRow(o, updatedOrder) ? updatedOrder : o
    ));
    setSelectedOrderForKarigar(null);
    setWhatsappModalData(updatedOrder);

    try {
      const params = new URLSearchParams({
        action: 'updateKarigar',
        rowIndex: updatedOrder.rowIndex || '',
        orderSheetNo: updatedOrder.orderSheetNo || '',
        customerName: updatedOrder.customerName || '',
        contactNumber: updatedOrder.contactNumber || '',
        jewelleryItem: updatedOrder.jewelleryItem || '',
        tagNumber: updatedOrder.tagNumber || '',
        karigarName: updatedOrder.karigarName || '',
        'Gold Weight(g)': updatedOrder['Gold Weight(g)'] || '',
        'Diamond Weight(ct)': updatedOrder['Diamond Weight(ct)'] || '',
        colorStone: updatedOrder.colorStone || '',
        colorTone: updatedOrder.colorTone || '',
        purity: updatedOrder.purity || '',
        size: updatedOrder.size || '',
        orderDescription: updatedOrder.orderDescription || '',
        karigarDod: extractDateOnly(updatedOrder.karigarDod) || '',
        alterationDetails: updatedOrder.alterationDetails || '',
        productStatus: resolvedStatus
      });

      await fetch(`${GOOGLE_SHEETS_API_URL}?${params.toString()}`, {
        method: "GET"
      });

      setTimeout(() => {
        fetchOrdersFromSheet();
      }, 2000);
    } catch (err) {
      console.error("Error saving Karigar Work Order:", err);
    }
  };

  const matchesStatusFilter = (order, selectedStatus) => {
    if (selectedStatus === 'ALL') return true;
    const pStatus = (order.productStatus || '--Not Assign--').toLowerCase();
    if (selectedStatus === 'Under Process') {
      return pStatus.includes('process') || pStatus === 'assigned';
    }
    if (selectedStatus === 'Ready but bill pending') {
      return pStatus === 'ready but bill pending' || pStatus.includes('bill pending');
    }
    if (selectedStatus === 'Packed') {
      return pStatus === 'packed';
    }
    if (selectedStatus === '--Not Assign--') {
      return !order.productStatus || order.productStatus === '' || pStatus.includes('not assign');
    }
    return pStatus === selectedStatus.toLowerCase();
  };

  const matchesDateRange = (order, startDate, endDate) => {
    if (!startDate && !endDate) return true;
    const cleanDOD = extractDateOnly(order.deliveryDate);
    if (!cleanDOD || cleanDOD === 'N/A') return false;
    if (startDate && cleanDOD < startDate) return false;
    if (endDate && cleanDOD > endDate) return false;
    return true;
  };

  const handleExportFilteredCSV = () => {
    let listToExport = filteredOrders;

    listToExport = listToExport.filter(o => matchesDateRange(o, exportStartDate, exportEndDate));

    if (exportSalesperson !== 'ALL') {
      listToExport = listToExport.filter(o => (o.salesPerson || '') === exportSalesperson);
    }

    if (exportExecutive !== 'ALL') {
      listToExport = listToExport.filter(o => (o.orderPerson || '') === exportExecutive);
    }

    if (exportStatus !== 'ALL') {
      listToExport = listToExport.filter(o => matchesStatusFilter(o, exportStatus));
    }

    const headers = "Order Sheet,Customer Name,Sales Person,Order Person,Color Stone,Advance Amount,DOD (Promised),Product Status,Daily Remarks\n";
    const rows = listToExport.map(o => {
      const sheetNo = `"${(o.orderSheetNo || '').replace(/"/g, '""')}"`;
      const custName = `"${(o.customerName || '').replace(/"/g, '""')}"`;
      const salesP = `"${(o.salesPerson || '').replace(/"/g, '""')}"`;
      const orderP = `"${(o.orderPerson || '').replace(/"/g, '""')}"`;
      const cStone = `"${(o.colorStone || '').replace(/"/g, '""')}"`;
      const adv = `"${String(o.advanceAmount || '').replace(/"/g, '""')}"`;
      const dod = `"${formatDDMM(o.deliveryDate).replace(/"/g, '""')}"`;
      const status = `"${(o.productStatus || '--Not Assign--').replace(/"/g, '""')}"`;
      const remarks = `"${(o.dailyRemarks || '').replace(/"/g, '""')}"`;
      return `${sheetNo},${custName},${salesP},${orderP},${cStone},${adv},${dod},${status},${remarks}`;
    }).join("\n");

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Namah_Orders_Export_${exportStartDate || 'All'}_to_${exportEndDate || 'All'}.csv`;
    a.click();
    setShowExportModal(false);
  };

  const buildWhatsAppMessage = (order) => {
    const fullOrder = (orders || []).find(o => isSameOrderRow(o, order)) || order;

    const goldWt = fullOrder['Gold Weight(g)'] || fullOrder.goldWeight || '';
    const diamondWt = fullOrder['Diamond Weight(ct)'] || fullOrder.diamondWeight || '';
    const colorStone = fullOrder.colorStone || '';
    const orderDesc = fullOrder.orderDescription || '';

    let msg = `*Karigar Work Order*\n\n` +
      `🔢 *Order Sheet:* ${fullOrder.orderSheetNo || 'N/A'}\n` +
      `💍 *Jewellery Item:* ${fullOrder.jewelleryItem || 'N/A'}\n` +
      `🏷️ *Tag Number:* ${fullOrder.tagNumber || 'N/A'}\n` +
      `🛠️ *Karigar:* ${fullOrder.karigarName || 'N/A'}\n`;

    if (goldWt) msg += `🟡 *Gold Weight:* ${goldWt}g\n`;
    if (diamondWt) msg += `💎 *Diamond Weight:* ${diamondWt}ct\n`;
    if (colorStone) msg += `🔮 *Color Stone:* ${colorStone}\n`;

    if (fullOrder.colorTone) msg += `🎨 *Color Tone:* ${fullOrder.colorTone}\n`;
    if (fullOrder.purity) msg += `✨ *Purity:* ${fullOrder.purity}\n`;
    if (fullOrder.size) msg += `📏 *Size:* ${fullOrder.size}\n`;
    
    if (orderDesc && orderDesc.trim() !== '') {
      msg += `📝 *Order Description:* ${orderDesc}\n`;
    }

    if (fullOrder.alterationDetails) msg += `🔄 *Alternation If Any:* ${fullOrder.alterationDetails}\n`;
    
    msg += `⏱️ *Karigar DOD:* ${extractDateOnly(fullOrder.karigarDod)}\n\n`;

    return msg;
  };

  const buildConsolidatedCustomerMessage = (clientOrOrders, maybeOrders) => {
    let clientOrders = [];

    if (Array.isArray(clientOrOrders)) {
      clientOrders = clientOrOrders;
    } else if (Array.isArray(maybeOrders)) {
      clientOrders = maybeOrders;
    } else if (clientOrOrders && typeof clientOrOrders === 'object') {
      const candidateArray =
        clientOrOrders.orders ||
        clientOrOrders.history ||
        clientOrOrders.items ||
        clientOrOrders.orderList ||
        clientOrOrders.purchases ||
        Object.values(clientOrOrders).find(v => Array.isArray(v));

      if (Array.isArray(candidateArray)) {
        clientOrders = candidateArray;
      } else {
        const targetName = String(clientOrOrders.customerName || clientOrOrders.name || '').trim().toLowerCase();
        const targetPhone = String(clientOrOrders.contactNumber || clientOrOrders.phone || clientOrOrders.contact || '').trim();
        clientOrders = (orders || []).filter(o => {
          const oName = String(o.customerName || '').trim().toLowerCase();
          const oPhone = String(o.contactNumber || o.phone || '').trim();
          return (targetName && oName === targetName) || (targetPhone && targetPhone.length >= 5 && oPhone === targetPhone);
        });
      }
    } else if (typeof clientOrOrders === 'string') {
      const targetName = clientOrOrders.trim().toLowerCase();
      clientOrders = (orders || []).filter(o => String(o.customerName || '').trim().toLowerCase() === targetName);
    }

    const first = clientOrders[0] || (typeof clientOrOrders === 'object' ? clientOrOrders : {}) || {};
    const customerName =
      (typeof clientOrOrders === 'object' ? (clientOrOrders.name || clientOrOrders.customerName) : '') ||
      first.customerName ||
      'Valued Customer';

    let msg = `*NAMAH JEWELLERS — ORDER SUMMARY*\n`;
    msg += `👤 *Customer:* ${customerName}\n`;
    msg += `📦 *Total Orders:* ${clientOrders.length}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;

    clientOrders.forEach((item, idx) => {
      const status = item.productStatus || item.orderStatus || item.status || 'Under Process';
      const dod = extractDateOnly(item.promisedDeliveryDate || item.clientDod);
      const goldWt = item['Gold Weight(g)'] || item.goldWeight || '';
      const diamondWt = item['Diamond Weight(ct)'] || item.diamondWeight || '';

      msg += `\n*${idx + 1}. ${item.jewelleryItem || 'Jewellery Item'}*`;
      if (item.orderSheetNo) msg += ` (Sheet: ${item.orderSheetNo})`;
      msg += `\n   • Purity: ${item.purity || '-'} | Status: ${status}`;
      if (goldWt) msg += `\n   • Est. Gold: ${goldWt}g`;
      if (diamondWt) msg += ` | Diamond: ${diamondWt}ct`;
      if (dod && dod !== 'N/A') msg += `\n   • Promised DOD: ${dod}`;
    });

    msg += `\n\nThank you for choosing *Namah Jewellers*! ✨`;
    return msg;
  };

  const [sharingSlip, setSharingSlip] = useState(false);

  const createCombinedKarigarCardBlob = async (order, imageBlob) => {
    const canvas = document.createElement('canvas');
    const width = 1080;
    const height = 640;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    ctx.fillStyle = '#181b22';
    ctx.fillRect(22, 22, width - 44, 76);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('NAMAH JEWELLERS — KARIGAR WORK ORDER', 44, 70);

    const imgX = 44;
    const imgY = 122;
    const imgSize = 470;
    ctx.fillStyle = '#1e222b';
    ctx.fillRect(imgX, imgY, imgSize, imgSize);

    if (imageBlob) {
      const imgBitmap = await createImageBitmap(imageBlob);
      const scale = Math.min(imgSize / imgBitmap.width, imgSize / imgBitmap.height);
      const drawW = imgBitmap.width * scale;
      const drawH = imgBitmap.height * scale;
      const offsetX = imgX + (imgSize - drawW) / 2;
      const offsetY = imgY + (imgSize - drawH) / 2;
      ctx.drawImage(imgBitmap, offsetX, offsetY, drawW, drawH);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('No Product Photo', imgX + 130, imgY + 240);
    }

    const fullOrder = (orders || []).find(o => isSameOrderRow(o, order)) || order;

    const lines = [
      ['Order Sheet:', fullOrder.orderSheetNo || 'N/A', '#fbbf24'],
      ['Jewellery Item:', fullOrder.jewelleryItem || 'N/A', '#ffffff'],
      ['Tag Number:', fullOrder.tagNumber || 'N/A', '#e2e8f0'],
      ['Karigar:', fullOrder.karigarName || 'N/A', '#34d399'],
      ['Gold Weight:', (fullOrder['Gold Weight(g)'] || fullOrder.goldWeight) ? `${fullOrder['Gold Weight(g)'] || fullOrder.goldWeight}g` : '-', '#e2e8f0'],
      ['Diamond Wt:', (fullOrder['Diamond Weight(ct)'] || fullOrder.diamondWeight) ? `${fullOrder['Diamond Weight(ct)'] || fullOrder.diamondWeight}ct` : '-', '#e2e8f0'],
      ['Color Stone:', fullOrder.colorStone || '-', '#e2e8f0'],
      ['Purity / Tone:', `${fullOrder.purity || '-'}  |  ${fullOrder.colorTone || '-'}`, '#e2e8f0'],
      ['Size:', fullOrder.size || '-', '#e2e8f0'],
      ['Karigar DOD:', String(fullOrder.karigarDod || '').split('T')[0] || 'N/A', '#f87171'],
      ['Description:', fullOrder.orderDescription || '-', '#cbd5e1']
    ];

    let textX = 545;
    let textY = 152;
    lines.forEach(([label, value, color]) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(label, textX, textY);

      ctx.fillStyle = color;
      ctx.font = 'bold 22px sans-serif';
      const cleanVal = String(value).slice(0, 32);
      ctx.fillText(cleanVal, textX + 155, textY);
      textY += 42;
    });

    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  };

  const handleShareKarigarSlip = async (order) => {
    setSharingSlip(true);
    const slipText = buildWhatsAppMessage(order);
    const imgUrl = formatDriveUrl(order, 'w1200');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(slipText).catch(() => {});
      }

      let imageBlob = null;
      if (imgUrl) {
        const response = await fetch(imgUrl);
        if (response.ok) {
          imageBlob = await response.blob();
        }
      }

      if (imageBlob && navigator.canShare) {
        const file = new File([imageBlob], `${order.orderSheetNo || 'Karigar_Order'}.jpg`, {
          type: imageBlob.type || 'image/jpeg'
        });

        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `Karigar Work Order - ${order.orderSheetNo || ''}`,
            text: slipText
          });
          setSharingSlip(false);
          return;
        }
      }

      const encodedText = encodeURIComponent(slipText);
      window.open(`https://wa.me/?text=${encodedText}`, '_blank');
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error("Share failed:", err);
      }
    } finally {
      setSharingSlip(false);
    }
  };

  const generateCustomerPDFSlip = (client) => {
    const activeItems = client.ordersList.filter(ord => {
      const status = (ord.productStatus || ord.status || '').toLowerCase();
      return status !== 'delivered';
    });

    const itemsToPrint = activeItems.length > 0 ? activeItems : client.ordersList;
    const firstOrder = itemsToPrint[0] || {};
    const salesPersonName = firstOrder.salesPerson || 'Sohil';
    const orderSheetNumbers = Array.from(
      new Set(itemsToPrint.map(o => o.orderSheetNo).filter(Boolean))
    ).join(', ') || 'N/A';

    const orderDate = formatDDMM(firstOrder.orderTakenDate || new Date().toISOString().split('T')[0]);
    const dodDates = Array.from(
      new Set(itemsToPrint.map(o => formatDDMM(o.deliveryDate)).filter(d => d && d !== 'N/A'))
    ).join(', ') || 'N/A';

    const totalAdvance = itemsToPrint.reduce(
      (sum, ord) => sum + (parseFloat(ord.advanceAmount) || 0),
      0
    );

    const isExec1 = ['hema', 'sohil'].includes(salesPersonName.toLowerCase());
    const isExec2 = ['akansha', 'mohit', 'yogita', 'deepika', 'ziya'].includes(salesPersonName.toLowerCase());
    const logoUrl = `${import.meta.env.BASE_URL}logo.png`;

    const rowsHtml = itemsToPrint
      .map((ord, idx) => {
        const gWt = ord['Gold Weight(g)'] || ord.goldWeight || '';
        const dWt = ord['Diamond Weight(ct)'] || ord.diamondWeight || '';
        const specs = [
          ord.purity ? `Purity: ${ord.purity}` : '',
          gWt ? `Gold: ${gWt}g` : '',
          dWt ? `Dia: ${dWt}ct` : '',
          ord.colorStone ? `Stone: ${ord.colorStone}` : '',
          ord.colorTone ? `Tone: ${ord.colorTone}` : '',
          ord.size ? `Size: ${ord.size}` : ''
        ]
          .filter(Boolean)
          .join(' | ');

        return `
          <tr>
            <td style="border:1px solid #999; padding:8px 6px; text-align:center; vertical-align:middle; font-weight:bold;">${idx + 1}</td>
            <td style="border:1px solid #999; padding:8px 8px; text-align:center; vertical-align:middle; font-weight:bold;">
              <div>${ord.orderSheetNo || '-'}</div>
              ${ord.tagNumber ? `<div style="font-size:10px; color:#555; font-weight:normal; margin-top:2px;">${ord.tagNumber}</div>` : ''}
            </td>
            <td style="border:1px solid #999; padding:8px 10px; text-align:left; vertical-align:middle;">
              <div style="font-weight:bold; color:#111;">${ord.jewelleryItem || 'Jewellery'}</div>
              ${specs ? `<div style="font-size:10px; color:#333; margin-top:2px;">${specs}</div>` : ''}
              ${ord.orderDescription ? `<div style="font-size:10px; color:#555; margin-top:2px;"><em>${ord.orderDescription}</em></div>` : ''}
            </td>
            <td style="border:1px solid #999; padding:8px 6px; text-align:center; vertical-align:middle;">${formatDDMM(ord.deliveryDate)}</td>
            <td style="border:1px solid #999; padding:8px 10px; text-align:right; vertical-align:middle; font-weight:bold;">${ord.advanceAmount ? '₹' + ord.advanceAmount : '-'}</td>
          </tr>
        `;
      })
      .join('');

    const slipHtml = `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #111; padding: 20px; max-width: 760px; margin: 0 auto; border: 2px solid #b45309; background: #fff; box-sizing: border-box;">
        <table style="width: 100%; border-collapse: collapse; border-bottom: 2px solid #b45309;">
          <tr>
            <td style="width: 31%; vertical-align: middle; text-align: left; padding-bottom: 12px; font-size: 11px; line-height: 1.65;">
              <div><strong>Sohil Fatnani:</strong> +91-9999629792</div>
              <div><strong>Mohit Fatnani:</strong> +91-9871761663</div>
              <div><strong>Namah Customer Care:</strong> +91-8368582277</div>
              <div style="margin-top: 4px; color: #b45309; font-weight: bold;">GST No.: 07AAOFN7544G1ZW</div>
            </td>

            <td style="width: 38%; vertical-align: middle; text-align: center; padding-bottom: 12px;">
              <img 
                src="${logoUrl}" 
                alt="Namah Jewellers" 
                style="height: 54px; width: auto; max-width: 170px; object-fit: contain; display: block; margin: 0 auto 8px auto;" 
              />
              <img 
                src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='26' viewBox='0 0 180 26'><rect x='1' y='1' width='178' height='24' rx='4' ry='4' fill='%23fef3c7' stroke='%23d97706' stroke-width='1.5'/><text x='90' y='13.5' text-anchor='middle' dominant-baseline='central' font-family='Arial, Helvetica, sans-serif' font-size='10.5' font-weight='800' letter-spacing='0.4' fill='%23111111'>CUSTOMER ORDER SLIP</text></svg>" 
                alt="Customer Order Slip" 
                style="width: 180px; height: 26px; display: block; margin: 0 auto;" 
              />
            </td>

            <td style="width: 31%; vertical-align: middle; text-align: right; padding-bottom: 12px; font-size: 11px; line-height: 1.65;">
              <div><strong>S. No:</strong> <span style="font-size: 13px; font-weight: 900; color: #92400e;">${orderSheetNumbers}</span></div>
              <div><strong>Date:</strong> ${orderDate}</div>
              <div style="margin-top: 4px; font-weight: bold;">Sales Executive Number:</div>
              <div>${isExec1 ? '☑' : '☐'} 1. 7042136377</div>
              <div>${isExec2 ? '☑' : '☐'} 2. 7042109377</div>
            </td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; background: #fffbeb; border: 1px solid #fcd34d; margin-top: 12px; font-size: 12px;">
          <tr>
            <td style="width: 55%; padding: 7px 12px 10px 12px; text-align: left; vertical-align: middle; line-height: 1.6;">
              <div><strong>Customer Name:</strong> ${client.customerName}</div>
              <div><strong>Contact No.:</strong> ${client.contactNumber}</div>
            </td>
            <td style="width: 45%; padding: 7px 12px 10px 12px; text-align: right; vertical-align: middle; line-height: 1.6;">
              <div><strong>Sales Person:</strong> ${salesPersonName}</div>
              <div><strong>Promised DOD:</strong> <span style="color: #047857; font-weight: bold;">${dodDates}</span></div>
            </td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11.5px;">
          <thead>
            <tr style="background: #92400e; color: #fff;">
              <th style="border: 1px solid #92400e; padding: 6px 6px 9px 6px; width: 42px; text-align: center; vertical-align: middle; line-height: 1.2;">Sr.</th>
              <th style="border: 1px solid #92400e; padding: 6px 8px 9px 8px; width: 105px; text-align: center; vertical-align: middle; line-height: 1.2;">Order / Tag</th>
              <th style="border: 1px solid #92400e; padding: 6px 10px 9px 10px; text-align: left; vertical-align: middle; line-height: 1.2;">Jewellery Item &amp; Specifications</th>
              <th style="border: 1px solid #92400e; padding: 6px 6px 9px 6px; width: 95px; text-align: center; vertical-align: middle; line-height: 1.2;">DOD</th>
              <th style="border: 1px solid #92400e; padding: 6px 10px 9px 10px; width: 90px; text-align: right; vertical-align: middle; line-height: 1.2;">Advance</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr style="background: #fef3c7; font-weight: bold;">
              <td colspan="4" style="border: 1px solid #999; padding: 6px 10px 9px 10px; text-align: right; vertical-align: middle; line-height: 1.2;">TOTAL ADVANCE RECEIVED:</td>
              <td style="border: 1px solid #999; padding: 6px 10px 9px 10px; text-align: right; vertical-align: middle; line-height: 1.2; color: #047857; font-size: 13px;">₹${totalAdvance}</td>
            </tr>
          </tfoot>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-top: 18px; border-top: 1px dashed #aaa; font-size: 11px;">
          <tr>
            <td style="width: 46%; padding-top: 12px; vertical-align: bottom; text-align: left;">
              <div style="border: 1px solid #d97706; background: #fffbeb; padding: 7px 12px 10px 12px; border-radius: 4px; line-height: 1.65;">
                <div style="font-weight: 900; color: #92400e; text-decoration: underline; margin-bottom: 2px;">MANDATORY</div>
                <div>1. Gold Rate 24KT (Charged): ${firstOrder.goldRate ? `<strong>₹${firstOrder.goldRate}</strong>` : '_______________'}</div>
                <div>2. Order By: <strong>${salesPersonName}</strong></div>
                <div>3. In File of: <strong>${firstOrder.orderPerson || 'Namah Jewellers'}</strong></div>
              </div>
            </td>

            <td style="width: 27%; padding-top: 12px; padding-left: 14px; vertical-align: bottom; text-align: center;">
              <div style="height: 40px;"></div>
              <div style="border-top: 1px solid #333; padding-top: 5px; font-weight: bold;">Customer Signature</div>
            </td>

            <td style="width: 27%; padding-top: 12px; padding-left: 14px; vertical-align: bottom; text-align: center;">
              <div style="height: 40px;"></div>
              <div style="border-top: 1px solid #333; padding-top: 5px; font-weight: bold;">Owner Signature</div>
            </td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-top: 14px;">
          <tr>
            <td style="background: #111; color: #fbbf24; text-align: center; vertical-align: middle; padding: 7px 10px 10px 10px; font-size: 10px; font-weight: bold; letter-spacing: 0.4px; line-height: 1.55;">
              10%-15% VARIATION POSSIBLE IN PRICING (DUE TO CHANGE IN WEIGHT)<br/>
              <span style="color: #fff;">NEW ORDER DELIVERY 15-20 DAYS &bull; REPAIR DELIVERY 7 DAYS &bull; SUNDAY NO DELIVERY</span>
            </td>
          </tr>
        </table>
      </div>
    `;

    const container = document.createElement('div');
    container.innerHTML = slipHtml;

    const cleanCustomerName = (client.customerName || 'Client').replace(/[^a-zA-Z0-9]/g, '_');
    const opt = {
      margin: 6,
      filename: `Namah_Order_Slip_${cleanCustomerName}_${orderSheetNumbers.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(container).save();
  };

  const orderBookAudits = useMemo(() => {
    const bookRanges = [
      { 
        name: 'Yogita', 
        books: [
          { start: 8151, end: 8225 },
          { start: 7476, end: 7550 },
          { start: 7401, end: 7475 },
          { start: 8376, end: 8450 }           
        ] 
      },
      { 
        name: 'Hema', 
        books: [
          { start: 8226, end: 8300 },
          { start: 7776, end: 7850 }
        ] 
      },
      { 
        name: 'Sohil', 
        books: [
          { start: 7626, end: 7700 }
        ] 
      },
      { 
        name: 'Mohit', 
        books: [
          { start: 7551, end: 7625 }
        ] 
      },
      { 
        name: 'Akansha', 
        books: [
          { start: 8451, end: 8525 },
          { start: 7701, end: 7775 },
          { start: 7251, end: 7325 },
          { start: 8301, end: 8375 }
        ] 
      },
      { 
        name: 'Deepika', 
        books: [
          { start: 8526, end: 8600 }
        ] 
      },
      { 
        name: 'Ziya', 
        books: [
          { start: 7101, end: 7175 }
        ] 
      }
    ];

    const auditResults = {};

    bookRanges.forEach(({ name, books }) => {
      const personOrders = orders.filter(
        o => (o.salesPerson || '').toLowerCase() === name.toLowerCase()
      );

      const enteredNumbers = new Set(
        personOrders.map(o => parseInt(o.orderSheetNo, 10)).filter(num => !isNaN(num))
      );

      const enteredArray = Array.from(enteredNumbers).sort((a, b) => a - b);
      const maxEntered = enteredArray.length > 0 ? Math.max(...enteredArray) : 0;

      const skippedPages = [];

      books.forEach(book => {
        for (let i = book.start; i <= book.end; i++) {
          if (maxEntered > 0 && i <= maxEntered && !enteredNumbers.has(i)) {
            skippedPages.push(i);
          }
        }
      });

      const rangeDisplay = books.map(b => `${b.start} - ${b.end}`).join(', ');

      auditResults[name] = {
        expectedRange: rangeDisplay,
        totalEntriesFound: personOrders.length,
        maxEntered,
        enteredPages: enteredArray,
        skippedPages
      };
    });

    return auditResults;
  }, [orders]);

  const uniqueCustomers = useMemo(() => {
    const map = {};
    orders.forEach(o => {
      if (!o.customerName) return;
      const status = (o.orderStatus || o.productStatus || '').toLowerCase();
      if (status === 'delivered') return;

      const key = o.contactNumber || o.customerName;
      if (!map[key]) {
        map[key] = {
          customerName: o.customerName,
          contactNumber: o.contactNumber || 'N/A',
          ordersCount: 0,
          salesPersons: new Set(),
          ordersList: []
        };
      }
      map[key].ordersCount += 1;
      if (o.salesPerson) map[key].salesPersons.add(o.salesPerson);
      map[key].ordersList.push(o);
    });
    return Object.values(map);
  }, [orders]);

  const filteredUniqueCustomers = useMemo(() => {
    if (!crmSearchQuery.trim()) return uniqueCustomers;
    const q = crmSearchQuery.toLowerCase();
    return uniqueCustomers.filter(client => 
      (client.customerName && client.customerName.toLowerCase().includes(q)) ||
      (client.contactNumber && client.contactNumber.toLowerCase().includes(q))
    );
  }, [uniqueCustomers, crmSearchQuery]);

  const activeKarigarOrders = useMemo(() => {
    return orders.filter(o => {
      const isDelivered = (o.orderStatus || '').toLowerCase() === 'delivered' || (o.productStatus || '').toLowerCase() === 'delivered';
      const pStatus = (o.productStatus || '').toLowerCase();
      return !isDelivered && o.isOn && (pStatus.includes('process') || pStatus === 'assigned' || pStatus === '' || pStatus.includes('not assign'));
    });
  }, [orders]);

  const offOrders = useMemo(() => {
    return orders.filter(order => {
      if ((order.orderStatus || '').toLowerCase() === 'delivered' || (order.productStatus || '').toLowerCase() === 'delivered') {
        return false;
      }
      if (!order.isOn) {
        if (offOrdersExecutiveFilter !== 'ALL' && order.orderPerson !== offOrdersExecutiveFilter) {
          return false;
        }
        if (offOrdersSalesFilter !== 'ALL' && order.salesPerson !== offOrdersSalesFilter) {
          return false;
        }
        return true;
      }
      return false;
    });
  }, [orders, offOrdersExecutiveFilter, offOrdersSalesFilter]);

  const baseFilteredOrdersForStats = useMemo(() => {
    return orders.filter(order => {
      if ((order.orderStatus || '').toLowerCase() === 'delivered' || (order.productStatus || '').toLowerCase() === 'delivered') {
        return false;
      }

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        (order.customerName && order.customerName.toLowerCase().includes(q)) ||
        (order.orderSheetNo && order.orderSheetNo.toLowerCase().includes(q)) ||
        (order.tagNumber && order.tagNumber.toLowerCase().includes(q)) ||
        (order.jewelleryItem && order.jewelleryItem.toLowerCase().includes(q)) ||
        (order.contactNumber && order.contactNumber.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (filterSalesperson !== 'ALL' && order.salesPerson !== filterSalesperson) return false;
      if (filterExecutive !== 'ALL' && order.orderPerson !== filterExecutive) return false;
      if (filterWorkType !== 'ALL' && (order.orderType || '').toUpperCase() !== filterWorkType) return false;
      if (!matchesDateRange(order, filterStartDate, filterEndDate)) return false;

      return true;
    });
  }, [orders, searchQuery, filterSalesperson, filterExecutive, filterWorkType, filterStartDate, filterEndDate]);

  const dynamicTotalActiveCount = baseFilteredOrdersForStats.length;

  const dynamicUnderProcessCount = baseFilteredOrdersForStats.filter(o => {
    const pStatus = (o.productStatus || '').toLowerCase();
    return pStatus.includes('process') || pStatus === 'assigned';
  }).length;

  const dynamicBillPendingCount = baseFilteredOrdersForStats.filter(o => {
    const pStatus = (o.productStatus || '').toLowerCase();
    return pStatus === 'ready but bill pending' || pStatus.includes('bill pending');
  }).length;

  const dynamicPackedCount = baseFilteredOrdersForStats.filter(o => {
    const pStatus = (o.productStatus || '').toLowerCase();
    return pStatus === 'packed';
  }).length;

  const filteredOrders = useMemo(() => {
    const filtered = baseFilteredOrdersForStats.filter(order => {
      if (!matchesStatusFilter(order, filterStatus)) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      const timeA = a._localTimestamp || 0;
      const timeB = b._localTimestamp || 0;
      if (timeA !== timeB) {
        return timeB - timeA; 
      }
      const idxA = a._fetchIndex !== undefined ? a._fetchIndex : 999999;
      const idxB = b._fetchIndex !== undefined ? b._fetchIndex : 999999;
      return idxA - idxB;
    });
  }, [baseFilteredOrdersForStats, filterStatus]);

  const hedgingStats = useMemo(() => {
    const parseAnyDate = (raw) => {
      if (!raw) return null;
      const str = String(raw).trim();
      const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
      if (dmy) {
        return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      }
      const ymd = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (ymd) {
        return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
      }
      const parsed = new Date(str);
      return isNaN(parsed.getTime()) ? null : parsed;
    };

    const refDate = parseAnyDate(hedgingCustomDate) || new Date();
    refDate.setHours(0, 0, 0, 0);

    const startOfWeek = new Date(refDate);
    const dayOfWeek = startOfWeek.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startOfWeek.setDate(startOfWeek.getDate() + diffToMon);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const allowedTypes = [
      'NEW',
      'AS IT IS (HM PENDING) NO CHANGE',
      'CUSTOMIZATION IN PRODUCT'
    ];

    let totalGrossWeight = 0;
    let totalPureWeight = 0;
    let totalGoldSaleValue = 0;
    let weighted24kNumerator = 0;
    const rows = [];

    orders.forEach((order) => {
      const oType = String(order.orderType || '').trim().toUpperCase();
      if (!allowedTypes.includes(oType)) return; // Excludes CLIENT REPAIR

      const orderDate = parseAnyDate(order.orderTakenDate || order.deliveryDate);
      if (!orderDate) return;
      orderDate.setHours(0, 0, 0, 0);

      let isInPeriod = false;
      if (hedgingPeriod === 'DAILY') {
        isInPeriod =
          orderDate.getFullYear() === refDate.getFullYear() &&
          orderDate.getMonth() === refDate.getMonth() &&
          orderDate.getDate() === refDate.getDate();
      } else if (hedgingPeriod === 'WEEKLY') {
        isInPeriod = orderDate >= startOfWeek && orderDate <= endOfWeek;
      } else if (hedgingPeriod === 'MONTHLY') {
        isInPeriod =
          orderDate.getFullYear() === refDate.getFullYear() &&
          orderDate.getMonth() === refDate.getMonth();
      }

      if (!isInPeriod) return;

      // Use first-form gold weight (initialGoldWeight) and pick max if a range is entered (e.g., "12-15g" -> 15)
      const firstFormRawWeight =
        order.initialGoldWeight ??
        order['Initial Gold Weight'] ??
        order['Order Gold Weight'] ??
        order['Form Gold Weight'] ??
        order.goldWeight ??
        order['Gold Weight(g)'] ??
        '';

      const grossWt = extractMaxGoldWeight(firstFormRawWeight);
      const rate24k = parseFloat(String(order.goldRate || order['Gold Rate'] || '0').replace(/[^\d.]/g, '')) || 0;
      if (grossWt <= 0 || rate24k <= 0) return;

      const purityStr = String(order.purity || '').toUpperCase();
      let purityPct = 60;
      if (purityStr.includes('22')) purityPct = 92;
      else if (purityStr.includes('18')) purityPct = 76;
      else purityPct = 60;

      const purityFactor = purityPct / 100;
      const effectiveRate = rate24k * purityFactor; // e.g. 13210 * 92% = 12153.2
      const pureWt = grossWt * purityFactor;
      const lineValue = grossWt * effectiveRate;

      totalGrossWeight += grossWt;
      totalPureWeight += pureWt;
      totalGoldSaleValue += lineValue;
      weighted24kNumerator += pureWt * rate24k;

      rows.push({
        orderSheetNo: order.orderSheetNo,
        customerName: order.customerName,
        orderType: oType,
        orderTakenDate: order.orderTakenDate,
        purity: order.purity || `${purityPct}%`,
        purityPct,
        grossWt,
        pureWt,
        rate24k,
        effectiveRate,
        lineValue
      });
    });

    const avgPuritySaleRate = totalGrossWeight > 0 ? totalGoldSaleValue / totalGrossWeight : 0;
    const avg24kHedgeRate = totalPureWeight > 0 ? weighted24kNumerator / totalPureWeight : 0;

    return {
      rows,
      totalOrders: rows.length,
      totalGrossWeight,
      totalPureWeight,
      totalGoldSaleValue,
      avgPuritySaleRate,
      avg24kHedgeRate
    };
  }, [orders, hedgingPeriod, hedgingCustomDate]);

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#111318] text-slate-100 flex items-center justify-center p-4 font-sans">
        <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
          <div className="flex flex-col items-center text-center border-b border-slate-800 pb-4">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="Namah Jewellers"
              className="w-14 h-14 rounded-2xl object-contain bg-white/95 p-1.5 shadow-lg mb-3"
            />
            <h1 className="text-lg font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500">
              NAMAH JEWELLERS
            </h1>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" /> Authorized Staff Access Only
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-[#111317] p-1.5 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => { setLoginRoleCategory('ADMIN'); setLoginNameInput('Admin'); setLoginPinInput(''); }}
              className={`py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                loginRoleCategory === 'ADMIN'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => { setLoginRoleCategory('ORDER_PERSON'); setLoginNameInput('Amardeep'); setLoginPinInput(''); }}
              className={`py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                loginRoleCategory === 'ORDER_PERSON'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Order Desk
            </button>
            <button
              type="button"
              onClick={() => { setLoginRoleCategory('SALESPERSON'); setLoginNameInput('Sohil'); setLoginPinInput(''); }}
              className={`py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                loginRoleCategory === 'SALESPERSON'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Salesperson
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginRoleCategory === 'ORDER_PERSON' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Order Executive</label>
                <select
                  value={loginNameInput}
                  onChange={(e) => setLoginNameInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-bold cursor-pointer focus:border-amber-500 focus:outline-none"
                >
                  <option value="Amardeep">Amardeep</option>
                  <option value="Gautam">Gautam</option>
                </select>
              </div>
            )}

            {loginRoleCategory === 'SALESPERSON' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Salesperson</label>
                <select
                  value={loginNameInput}
                  onChange={(e) => setLoginNameInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-bold cursor-pointer focus:border-amber-500 focus:outline-none"
                >
                  <option value="Sohil">Sohil</option>
                  <option value="Mohit">Mohit</option>
                  <option value="Hema">Hema</option>
                  <option value="Akansha">Akansha</option>
                  <option value="Yogita">Yogita</option>
                  <option value="Deepika">Deepika</option>
                  <option value="Ziya">Ziya</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Enter {loginRoleCategory === 'ADMIN' ? 'Admin' : loginNameInput} PIN
              </label>
              <input
                type="password"
                required
                placeholder="Enter Security PIN"
                value={loginPinInput}
                onChange={(e) => setLoginPinInput(e.target.value)}
                className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white text-center font-mono tracking-widest focus:border-amber-500 focus:outline-none"
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black py-3 rounded-xl text-sm shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              Unlock Portal
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111318] text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950 pb-20 md:pb-0">
      <header className="bg-[#181b22]/95 backdrop-blur-md border-b border-slate-800/80 px-3 sm:px-6 py-3 flex flex-col md:flex-row items-center justify-between sticky top-0 z-35 shadow-2xl gap-2.5">
        <div className="flex items-center justify-between w-full md:w-auto">
          <div className="flex items-center gap-2.5">
            <div className="bg-gradient-to-tr from-amber-600 via-amber-500 to-amber-300 p-2 sm:p-2.5 rounded-2xl shadow-lg shadow-amber-500/20">
              <img
                src={`${import.meta.env.BASE_URL}logo.png`}
                alt="Namah Jewellers"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-contain bg-white/95 p-1 shadow-lg"
              />
            </div>
            <div>
              <h1 className="text-sm sm:text-lg font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500">
                NAMAH JEWELLERS
              </h1>
              <p className="text-[10px] sm:text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${isLoggedIn ? 'bg-emerald-400 animate-pulse' : 'bg-amber-500'}`}></span>
                Mode: <strong className="text-amber-400 truncate max-w-[140px] sm:max-w-none">{isLoggedIn ? `${currentUserName} (${currentUserRole})` : 'View-Only'}</strong>
              </p>
            </div>
          </div>

          <div className="flex md:hidden items-center">
            {isLoggedIn ? (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 bg-red-500/10 border border-red-500/30 text-red-400 px-2.5 py-1.5 rounded-xl text-[11px] font-bold"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            ) : (
              <button
                onClick={() => setShowLoginModal(true)}
                className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 px-3 py-1.5 rounded-xl text-[11px] font-black shadow-md"
              >
                <LogIn className="w-3.5 h-3.5" /> Login
              </button>
            )}
          </div>
        </div>

        {/* Desktop Top Navigation */}
        <nav className="hidden md:flex bg-[#111317] p-1.5 rounded-2xl border border-slate-800/80 shadow-inner overflow-x-auto justify-center">
          {/* ADMIN ONLY: Dashboard */}
          {isAdminUser && (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Dashboard
            </button>
          )}

          {/* ALL ROLES: Orders (View) */}
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Orders
          </button>

          {/* ALL LOGGED IN ROLES (including Salesperson): New Order Form */}
          {isLoggedIn && (
            <button
              onClick={() => setActiveTab('new-order')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'new-order'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" /> New Order
            </button>
          )}

          {/* ADMIN & ORDER PERSON ONLY */}
          {isAuthorizedToEdit && (
            <>
              <button
                onClick={() => setActiveTab('off-orders')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === 'off-orders'
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <PowerOff className="w-3.5 h-3.5" /> OFF Orders ({offOrders.length})
              </button>
              <button
                onClick={() => setActiveTab('crm')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === 'crm'
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> CRM
              </button>
              <button
                onClick={() => setActiveTab('karigar')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  activeTab === 'karigar'
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Send className="w-3.5 h-3.5" /> Karigar ({activeKarigarOrders.length})
              </button>
            </>
          )}

          {/* ADMIN ONLY: Book Audit */}
          {isAdminUser && (
            <button
              onClick={() => setActiveTab('audit')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'audit'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25 font-extrabold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Book Audit
            </button>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isLoggedIn ? (
            <div className="flex items-center gap-2">
              <div className="bg-[#111317] border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span className="text-slate-200 font-bold">{currentUserName} ({currentUserRole})</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLoginModal(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-amber-500 via-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black px-4 py-2 rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-slate-950" /> LOGIN
            </button>
          )}
        </div>
      </header>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#181b22]/95 backdrop-blur-md border-t border-slate-800/90 px-1 py-1.5 grid grid-cols-6 gap-0.5 shadow-2xl">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all ${
            activeTab === 'dashboard' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <Sparkles className="w-4 h-4 mb-0.5" />
          <span>Dashboard</span>
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all ${
            activeTab === 'orders' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <Layers className="w-4 h-4 mb-0.5" />
          <span>Orders</span>
        </button>
        <button
          onClick={() => setActiveTab('off-orders')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all relative ${
            activeTab === 'off-orders' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <PowerOff className="w-4 h-4 mb-0.5" />
          <span>OFF ({offOrders.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('crm')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all ${
            activeTab === 'crm' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <Users className="w-4 h-4 mb-0.5" />
          <span>CRM</span>
        </button>
        <button
          onClick={() => setActiveTab('karigar')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all ${
            activeTab === 'karigar' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <Send className="w-4 h-4 mb-0.5" />
          <span>Karigar ({activeKarigarOrders.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[9px] font-bold transition-all ${
            activeTab === 'audit' ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400'
          }`}
        >
          <AlertTriangle className="w-4 h-4 mb-0.5" />
          <span>Audit</span>
        </button>
      </nav>

      <main className="flex-1 p-3 sm:p-6 max-w-[1450px] w-full mx-auto space-y-5 sm:space-y-6">
        {activeTab === 'dashboard' && (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button
                onClick={() => setShowNewBI(false)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  !showNewBI ? 'bg-amber-500 text-slate-950' : 'bg-[#181b22] text-slate-400 border border-slate-800'
                }`}
              >
                Current Dashboard
              </button>
              <button
                onClick={() => setShowNewBI(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  showNewBI ? 'bg-emerald-500 text-slate-950' : 'bg-[#181b22] text-slate-400 border border-slate-800'
                }`}
              >
                ✨ Executive BI Analytics (New)
              </button>
            </div>

            {showNewBI ? (
              <ExecutiveDashboard orders={orders} />
            ) : (
              <div className="space-y-6">
                {/* GOLD HEDGING & AVERAGE SALE RATE SECTION */}
                <div className="bg-[#181b22] border border-amber-500/30 rounded-2xl p-5 space-y-5 shadow-xl">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                    <div>
                      <h2 className="text-base font-black tracking-wide text-amber-400 flex items-center gap-2">
                        GOLD HEDGING & AVERAGE SALE RATE
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Includes <span className="text-slate-200 font-semibold">New</span>, <span className="text-slate-200 font-semibold">As It Is (HM Pending) No Change</span> & <span className="text-slate-200 font-semibold">Customization</span> • Excludes Client Repair (22K = 92%, 18K = 76%, Other = 60%)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex bg-[#111318] p-1 rounded-xl border border-slate-800">
                        {['DAILY', 'WEEKLY', 'MONTHLY'].map((period) => (
                          <button
                            key={period}
                            type="button"
                            onClick={() => setHedgingPeriod(period)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                              hedgingPeriod === period
                                ? 'bg-amber-500 text-slate-950 shadow'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {period}
                          </button>
                        ))}
                      </div>

                      <input
                        type="date"
                        value={hedgingCustomDate}
                        onChange={(e) => setHedgingCustomDate(e.target.value)}
                        className="bg-[#111318] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Summary KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="bg-[#111318] border border-slate-800 rounded-xl p-3.5">
                      <div className="text-[11px] font-bold text-slate-400 uppercase">Eligible Orders</div>
                      <div className="text-xl font-black text-white mt-1">{hedgingStats.totalOrders}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Repair orders excluded</div>
                    </div>

                    <div className="bg-[#111318] border border-slate-800 rounded-xl p-3.5">
                      <div className="text-[11px] font-bold text-slate-400 uppercase">Gross Gold Weight</div>
                      <div className="text-xl font-black text-slate-100 mt-1">{hedgingStats.totalGrossWeight.toFixed(3)} g</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">22K / 18K / 14K combined</div>
                    </div>

                    <div className="bg-[#111318] border border-amber-500/30 rounded-xl p-3.5">
                      <div className="text-[11px] font-bold text-amber-400 uppercase">Pure Gold Weight (24K)</div>
                      <div className="text-xl font-black text-amber-300 mt-1">{hedgingStats.totalPureWeight.toFixed(3)} g</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Exact 24K hedge quantity</div>
                    </div>

                    <div className="bg-[#111318] border border-emerald-500/30 rounded-xl p-3.5">
                      <div className="text-[11px] font-bold text-emerald-400 uppercase">Avg Purity Sale Rate</div>
                      <div className="text-xl font-black text-emerald-300 mt-1">₹{hedgingStats.avgPuritySaleRate.toFixed(2)}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Weighted per gram sold</div>
                    </div>

                    <div className="bg-gradient-to-br from-amber-500/15 to-amber-600/5 border border-amber-500/40 rounded-xl p-3.5">
                      <div className="text-[11px] font-bold text-amber-300 uppercase">Avg 24K Hedge Rate</div>
                      <div className="text-xl font-black text-amber-400 mt-1">₹{hedgingStats.avg24kHedgeRate.toFixed(2)}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">24K benchmark average</div>
                    </div>
                  </div>

                  {/* Breakdown Table */}
                  <div className="overflow-x-auto border border-slate-800 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#111318] text-slate-400 border-b border-slate-800 uppercase text-[10px]">
                          <th className="py-2.5 px-3">Order #</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Order Type</th>
                          <th className="py-2.5 px-3">Purity (%)</th>
                          <th className="py-2.5 px-3 text-right">24K Rate</th>
                          <th className="py-2.5 px-3 text-right">Calc Rate (Rate × %)</th>
                          <th className="py-2.5 px-3 text-right">Gross Wt</th>
                          <th className="py-2.5 px-3 text-right">Pure Wt (24K)</th>
                          <th className="py-2.5 px-3 text-right">Gold Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {hedgingStats.rows.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-6 text-center text-slate-500">
                              No eligible gold orders found for this {hedgingPeriod.toLowerCase()} period.
                            </td>
                          </tr>
                        ) : (
                          hedgingStats.rows.map((r, idx) => (
                            <tr key={`${r.orderSheetNo}-${idx}`} className="hover:bg-slate-800/30">
                              <td className="py-2.5 px-3 font-bold text-amber-400">{r.orderSheetNo}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-300">{formatDDMM(r.orderTakenDate)}</td>
                              <td className="py-2.5 px-3 text-slate-300">{r.orderType}</td>
                              <td className="py-2.5 px-3 font-bold text-white">
                                {r.purity} <span className="text-amber-400">({r.purityPct}%)</span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-300">₹{r.rate24k.toFixed(2)}</td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">₹{r.effectiveRate.toFixed(2)}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-200">{r.grossWt.toFixed(3)}g</td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-300">{r.pureWt.toFixed(3)}g</td>
                              <td className="py-2.5 px-3 text-right font-mono text-white">₹{r.lineValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'dashboard' && !showNewBI && (() => {
          const allLiveOrders = orders.filter(o => {
            const isDelivered = (o.orderStatus || '').toLowerCase() === 'delivered' || (o.productStatus || '').toLowerCase() === 'delivered';
            return !isDelivered;
          });

          const formatDateDDMM = (dateStr) => {
            const clean = extractDateOnly(dateStr);
            if (!clean || clean === 'N/A') return 'N/A';
            const parts = clean.split('-');
            if (parts.length === 3) {
              return `${parts[2]}/${parts[1]}`;
            }
            return clean;
          };

          const getStatusStr = (o) => {
            const pStatus = (o.productStatus || '').toLowerCase();
            if (!o.productStatus || o.productStatus === '' || pStatus.includes('not assign')) {
              return '--Not Assign--';
            } else if (pStatus.includes('process') || pStatus === 'assigned') {
              return 'Under Process';
            } else if (pStatus === 'ready but bill pending' || pStatus.includes('bill pending')) {
              return 'Ready but bill pending';
            } else if (pStatus === 'packed') {
              return 'Packed';
            }
            return toProperCase(o.productStatus);
          };

          const ordersForSalesBreakdown = allLiveOrders.filter(o => {
            if (dashboardExecFilter !== 'ALL' && o.orderPerson !== dashboardExecFilter) return false;
            if (dashboardStatusFilter !== 'ALL' && getStatusStr(o) !== dashboardStatusFilter) return false;
            if (!matchesDateRange(o, dashboardStartDate, dashboardEndDate)) return false;
            return true;
          });

          const ordersForExecBreakdown = allLiveOrders.filter(o => {
            if (dashboardSalesFilter !== 'ALL' && o.salesPerson !== dashboardSalesFilter) return false;
            if (dashboardStatusFilter !== 'ALL' && getStatusStr(o) !== dashboardStatusFilter) return false;
            if (!matchesDateRange(o, dashboardStartDate, dashboardEndDate)) return false;
            return true;
          });

          const ordersForStatusBreakdown = allLiveOrders.filter(o => {
            if (dashboardSalesFilter !== 'ALL' && o.salesPerson !== dashboardSalesFilter) return false;
            if (dashboardExecFilter !== 'ALL' && o.orderPerson !== dashboardExecFilter) return false;
            if (!matchesDateRange(o, dashboardStartDate, dashboardEndDate)) return false;
            return true;
          });

          const liveBySalesAll = {};
          ordersForSalesBreakdown.forEach(o => {
            const sp = o.salesPerson || 'Unassigned';
            liveBySalesAll[sp] = (liveBySalesAll[sp] || 0) + 1;
          });

          const liveByExecAll = {};
          ordersForExecBreakdown.forEach(o => {
            const ep = o.orderPerson || 'Unassigned';
            liveByExecAll[ep] = (liveByExecAll[ep] || 0) + 1;
          });

          const liveByStatusAll = {};
          ordersForStatusBreakdown.forEach(o => {
            const st = getStatusStr(o);
            liveByStatusAll[st] = (liveByStatusAll[st] || 0) + 1;
          });

          const dashboardFilteredOrders = allLiveOrders.filter(o => {
            if (dashboardSalesFilter !== 'ALL' && o.salesPerson !== dashboardSalesFilter) return false;
            if (dashboardExecFilter !== 'ALL' && o.orderPerson !== dashboardExecFilter) return false;
            if (dashboardStatusFilter !== 'ALL' && getStatusStr(o) !== dashboardStatusFilter) return false;
            if (!matchesDateRange(o, dashboardStartDate, dashboardEndDate)) return false;
            return true;
          });

          const todayDateStr = new Date().toISOString().split('T')[0];

          const sortedMasterLiveOrders = [...dashboardFilteredOrders].sort((a, b) => {
            const dodA = extractDateOnly(a.deliveryDate);
            const dodB = extractDateOnly(b.deliveryDate);
            const isTodayA = dodA === todayDateStr;
            const isTodayB = dodB === todayDateStr;

            if (isTodayA && !isTodayB) return -1;
            if (!isTodayA && isTodayB) return 1;

            if (dodA !== 'N/A' && dodB !== 'N/A') {
              return new Date(dodA).getTime() - new Date(dodB).getTime();
            }
            return 0;
          });

          const handleExportMasterListCSV = () => {
            let listToExport = allLiveOrders;

            listToExport = listToExport.filter(o => matchesDateRange(o, masterExportStartDate, masterExportEndDate));

            if (masterExportSalesperson !== 'ALL') {
              listToExport = listToExport.filter(o => (o.salesPerson || '') === masterExportSalesperson);
            }

            if (masterExportExecutive !== 'ALL') {
              listToExport = listToExport.filter(o => (o.orderPerson || '') === masterExportExecutive);
            }

            if (masterExportStatus !== 'ALL') {
              listToExport = listToExport.filter(o => matchesStatusFilter(o, masterExportStatus));
            }

            const groupedMap = {};
            listToExport.forEach(ord => {
              const custKey = (ord.customerName || 'Unknown').trim().toUpperCase();
              if (!groupedMap[custKey]) {
                groupedMap[custKey] = {
                  customerName: ord.customerName || 'N/A',
                  items: []
                };
              }
              groupedMap[custKey].items.push(ord);
            });

            const consolidatedRows = Object.values(groupedMap);

            const headers = "Customer Name,Order / Tag,Item Count,Sales Person,Order Person,Total Advance,DOD (Promised),Product Status,Daily Remarks\n";
            const rows = consolidatedRows.map(cust => {
              const custName = `"${(cust.customerName || '').replace(/"/g, '""')}"`;
              const orderTags = `"${cust.items.map(i => `${i.orderSheetNo || ''} (${i.tagNumber || 'NA'})`).join(' | ').replace(/"/g, '""')}"`;
              const itemCount = cust.items.length;
              const salesP = `"${Array.from(new Set(cust.items.map(i => i.salesPerson).filter(Boolean))).join(', ').replace(/"/g, '""')}"`;
              const orderP = `"${Array.from(new Set(cust.items.map(i => i.orderPerson).filter(Boolean))).join(', ').replace(/"/g, '""')}"`;
              const totalAdv = cust.items.reduce((sum, i) => sum + (parseFloat(i.advanceAmount) || 0), 0);
              const advCell = `"${totalAdv > 0 ? totalAdv : ''}"`;
              const uniqueDods = Array.from(new Set(cust.items.map(i => formatDateDDMM(i.deliveryDate)).filter(Boolean)));
              const dods = `"${uniqueDods.join(' | ').replace(/"/g, '""')}"`;
              const statuses = `"${cust.items.map(i => getStatusStr(i)).join(' | ').replace(/"/g, '""')}"`;
              const remarks = `"${cust.items.map(i => i.dailyRemarks || '--').join(' | ').replace(/"/g, '""')}"`;

              return `${custName},${orderTags},${itemCount},${salesP},${orderP},${advCell},${dods},${statuses},${remarks}`;
            }).join("\n");

            const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Master_Live_Orders_Consolidated_${masterExportStartDate || todayDateStr}.csv`;
            a.click();
            setShowMasterExportModal(false);
          };

          const totalLiveOrders = dashboardFilteredOrders.length;

          const uniqueLiveOrdersMap = {};
          dashboardFilteredOrders.forEach(o => {
            const rawKey = o.orderSheetNo || o.tagNumber;
            if (rawKey) {
              const key = String(rawKey).trim().toUpperCase();
              uniqueLiveOrdersMap[key] = true;
            }
          });
          const totalUniqueLiveOrders = Object.keys(uniqueLiveOrdersMap).length;

          const dashboardOffOrdersCount = dashboardFilteredOrders.filter(o => !o.isOn).length;

          const customerGroups = {};
          dashboardFilteredOrders.forEach(o => {
            const custKey = o.contactNumber || o.customerName || 'Unknown';
            if (!customerGroups[custKey]) {
              customerGroups[custKey] = { customerName: o.customerName, contactNumber: o.contactNumber, items: [] };
            }
            customerGroups[custKey].items.push(o);
          });

          const getEarliestDod = (items) => {
            const validDates = items
              .map(i => extractDateOnly(i.deliveryDate))
              .filter(d => d && d !== 'N/A')
              .sort();
            return validDates.length > 0 ? validDates[0] : 'N/A';
          };

          const sortByPromisedDod = (a, b) => {
            if (a.earliestDod === 'N/A' && b.earliestDod === 'N/A') return 0;
            if (a.earliestDod === 'N/A') return 1;
            if (b.earliestDod === 'N/A') return -1;
            return new Date(a.earliestDod).getTime() - new Date(b.earliestDod).getTime();
          };

          const billPendingCustomers = [];
          const packedCustomers = [];

          Object.values(customerGroups).forEach(cust => {
            const earliestDod = getEarliestDod(cust.items);
            const uniqueDodsDisplay = Array.from(
              new Set(cust.items.map(i => formatDateDDMM(i.deliveryDate)).filter(d => d && d !== 'N/A'))
            ).join(', ') || 'N/A';

            const enrichedCust = { ...cust, earliestDod, uniqueDodsDisplay };

            const allBillPending = cust.items.length > 0 && cust.items.every(item => {
              const st = (item.productStatus || '').toLowerCase();
              return st === 'ready but bill pending' || st.includes('bill pending');
            });
            if (allBillPending) billPendingCustomers.push(enrichedCust);

            const allPacked = cust.items.length > 0 && cust.items.every(item => {
              const st = (item.productStatus || '').toLowerCase();
              return st === 'packed';
            });
            if (allPacked) packedCustomers.push(enrichedCust);
          });

          billPendingCustomers.sort(sortByPromisedDod);
          packedCustomers.sort(sortByPromisedDod);

          const hasActiveDashboardFilters =
            dashboardSalesFilter !== 'ALL' ||
            dashboardExecFilter !== 'ALL' ||
            dashboardStatusFilter !== 'ALL' ||
            dashboardStartDate !== '' ||
            dashboardEndDate !== '';

          return (
            <div className="space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-3 sm:pb-4 gap-2">
                <h3 className="text-base sm:text-lg font-black text-amber-400 flex items-center gap-2">
                  <Sparkles className="w-5 h-5" /> Comprehensive Business Dashboard
                </h3>
                <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
                  {hasActiveDashboardFilters && (
                    <button
                      onClick={() => {
                        setDashboardSalesFilter('ALL');
                        setDashboardExecFilter('ALL');
                        setDashboardStatusFilter('ALL');
                        setDashboardStartDate('');
                        setDashboardEndDate('');
                      }}
                      className="px-3 py-1.5 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
                    </button>
                  )}
                  <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-[11px] sm:text-xs font-bold">
                    Active Live Metrics
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                <div className="bg-[#181b22] border border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-lg">
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase">TOTAL ACTIVE ORDERS</p>
                  <h4 className="text-xl sm:text-2xl font-black text-white mt-1">{totalLiveOrders}</h4>
                </div>
                <div className="bg-[#181b22] border border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-lg">
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase">TOTAL ACTIVE ORDER SHEET</p>
                  <h4 className="text-xl sm:text-2xl font-black text-amber-400 mt-1">{totalUniqueLiveOrders}</h4>
                </div>
                
                <div 
                  onClick={() => {
                    const el = document.getElementById('bill-pending-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="bg-[#181b22] border border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-lg cursor-pointer hover:border-emerald-500/50 transition-all"
                >
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase">BILL PENDING</p>
                  <h4 className="text-xl sm:text-2xl font-black text-emerald-400 mt-1">{billPendingCustomers.length}</h4>
                </div>

                <div 
                  onClick={() => {
                    const el = document.getElementById('packed-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="bg-[#181b22] border border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-lg cursor-pointer hover:border-purple-500/50 transition-all"
                >
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase">FULLY PACKED</p>
                  <h4 className="text-xl sm:text-2xl font-black text-purple-400 mt-1">{packedCustomers.length}</h4>
                </div>

                <div 
                  onClick={() => setActiveTab('off-orders')}
                  className="col-span-2 lg:col-span-1 bg-[#181b22] border border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-lg cursor-pointer hover:border-amber-500/50 transition-all"
                >
                  <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase">NOT PLACED TO KARIGAR</p>
                  <h4 className="text-xl sm:text-2xl font-black text-amber-500 mt-1">{dashboardOffOrdersCount}</h4>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#181b22] border border-slate-800 p-4 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black text-amber-400 uppercase border-b border-slate-800 pb-2">By Sales Person (Tap to Filter)</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Object.entries(liveBySalesAll).map(([sp, count], i) => (
                      <div 
                        key={i} 
                        onClick={() => setDashboardSalesFilter(dashboardSalesFilter === sp ? 'ALL' : sp)}
                        className={`flex justify-between text-xs text-slate-300 bg-[#111318] px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                          dashboardSalesFilter === sp ? 'border-amber-500 bg-amber-500/10 font-bold text-amber-300' : 'border-slate-800/80 hover:border-amber-500'
                        }`}
                      >
                        <span>{sp}</span>
                        <strong className="text-amber-400">{count}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#181b22] border border-slate-800 p-4 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black text-amber-400 uppercase border-b border-slate-800 pb-2">By Order Person (Tap to Filter)</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Object.entries(liveByExecAll).map(([ep, count], i) => (
                      <div 
                        key={i} 
                        onClick={() => setDashboardExecFilter(dashboardExecFilter === ep ? 'ALL' : ep)}
                        className={`flex justify-between text-xs text-slate-300 bg-[#111318] px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                          dashboardExecFilter === ep ? 'border-amber-500 bg-amber-500/10 font-bold text-amber-300' : 'border-slate-800/80 hover:border-amber-500'
                        }`}
                      >
                        <span>{ep}</span>
                        <strong className="text-amber-400">{count}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#181b22] border border-slate-800 p-4 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black text-amber-400 uppercase border-b border-slate-800 pb-2">Product Status Wise (Tap to Filter)</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Object.entries(liveByStatusAll).map(([st, count], i) => (
                      <div 
                        key={i} 
                        onClick={() => setDashboardStatusFilter(dashboardStatusFilter === st ? 'ALL' : st)}
                        className={`flex justify-between text-xs text-slate-300 bg-[#111318] px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                          dashboardStatusFilter === st ? 'border-amber-500 bg-amber-500/10 font-bold text-amber-300' : 'border-slate-800/80 hover:border-amber-500'
                        }`}
                      >
                        <span>{st}</span>
                        <strong className="text-amber-400">{count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* MASTER LIST OF ALL ACTIVE LIVE ORDERS */}
              <div className="bg-[#181b22] border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-black text-amber-400 uppercase">
                    Master List of All Active Live Orders ({sortedMasterLiveOrders.length})
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        setMasterExportSalesperson(dashboardSalesFilter);
                        setMasterExportExecutive(dashboardExecFilter);
                        setMasterExportStatus(dashboardStatusFilter);
                        setMasterExportStartDate(dashboardStartDate);
                        setMasterExportEndDate(dashboardEndDate);
                        setShowMasterExportModal(true);
                      }}
                      className="flex-1 sm:flex-initial justify-center bg-[#222630] hover:bg-[#2c3240] text-amber-400 border border-amber-500/30 font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Master CSV
                    </button>
                    <span className="text-[10px] sm:text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded-xl font-bold">
                      🔥 Today's DOD First
                    </span>
                  </div>
                </div>

                {/* Responsive Filters for Master List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5 bg-[#111318] border border-slate-800/80 rounded-xl p-3 text-xs">
                  <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-[#181b22] border border-slate-700/80 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <Filter className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-slate-400 text-[11px]">Salesperson:</span>
                    </div>
                    <select
                      value={dashboardSalesFilter}
                      onChange={(e) => setDashboardSalesFilter(e.target.value)}
                      className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                    >
                      <option value="ALL" className="bg-[#181b22]">All Salespersons</option>
                      {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(s => (
                        <option key={s} value={s} className="bg-[#181b22]">{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-[#181b22] border border-slate-700/80 rounded-xl px-3 py-2">
                    <span className="text-slate-400 text-[11px]">Order Executive:</span>
                    <select
                      value={dashboardExecFilter}
                      onChange={(e) => setDashboardExecFilter(e.target.value)}
                      className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                    >
                      <option value="ALL" className="bg-[#181b22]">All Executives</option>
                      <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                      <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between sm:justify-start gap-1.5 bg-[#181b22] border border-slate-700/80 rounded-xl px-3 py-2">
                    <span className="text-slate-400 text-[11px]">Product Status:</span>
                    <select
                      value={dashboardStatusFilter}
                      onChange={(e) => setDashboardStatusFilter(e.target.value)}
                      className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                    >
                      <option value="ALL" className="bg-[#181b22]">All Statuses</option>
                      <option value="Under Process" className="bg-[#181b22]">Under Process</option>
                      <option value="Ready but bill pending" className="bg-[#181b22]">Ready but bill pending</option>
                      <option value="Packed" className="bg-[#181b22]">Packed</option>
                      <option value="--Not Assign--" className="bg-[#181b22]">--Not Assign--</option>
                    </select>
                  </div>

                  {/* Promised DOD Date Range Filter */}
                  <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-2 bg-[#181b22] border border-slate-700/80 rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-slate-400 text-[11px]">DOD Range:</span>
                      </div>
                      {(dashboardStartDate || dashboardEndDate) && (
                        <button
                          onClick={() => {
                            setDashboardStartDate('');
                            setDashboardEndDate('');
                          }}
                          title="Clear Date Range"
                          className="sm:hidden text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                      <input
                        type="date"
                        value={dashboardStartDate}
                        onChange={(e) => setDashboardStartDate(e.target.value)}
                        title="Start Date (Promised DOD)"
                        className="w-full sm:w-auto bg-[#111318] border border-slate-700/80 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
                      />
                      <span className="hidden sm:inline text-slate-500 text-[11px]">to</span>
                      <input
                        type="date"
                        value={dashboardEndDate}
                        onChange={(e) => setDashboardEndDate(e.target.value)}
                        title="End Date (Promised DOD)"
                        className="w-full sm:w-auto bg-[#111318] border border-slate-700/80 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
                      />
                    </div>
                    {(dashboardStartDate || dashboardEndDate) && (
                      <button
                        onClick={() => {
                          setDashboardStartDate('');
                          setDashboardEndDate('');
                        }}
                        title="Clear Date Range"
                        className="hidden sm:inline text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* MOBILE CARD LIST FOR MASTER LIVE ORDERS */}
                <div className="md:hidden space-y-3">
                  {sortedMasterLiveOrders.length === 0 ? (
                    <div className="p-6 text-center text-slate-500 text-xs">No active live orders found.</div>
                  ) : (
                    sortedMasterLiveOrders.map((ord, idx) => {
                      const rawStatus = ord.productStatus ? String(ord.productStatus).trim() : '';
                      const isUnassigned = !rawStatus || rawStatus === '' || rawStatus.toLowerCase().includes('not assign');
                      const isToday = extractDateOnly(ord.deliveryDate) === todayDateStr;

                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl p-3.5 border space-y-2.5 shadow-md ${
                            isToday
                              ? 'bg-amber-500/10 border-amber-500/50'
                              : 'bg-[#111318] border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <DriveImage
                                order={ord}
                                size="w200"
                                placeholderText="Item"
                                onClick={() => setPreviewImage(formatDriveUrl(ord, 'w1600'))}
                                className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shrink-0 cursor-pointer"
                              />
                              <div>
                                <h5 className="text-sm font-black text-slate-100 leading-tight">{ord.customerName}</h5>
                                <p className="text-xs text-amber-400 font-bold mt-0.5">
                                  {ord.orderSheetNo} ({ord.tagNumber})
                                </p>
                              </div>
                            </div>

                            <span className={`px-2 py-1 rounded-lg text-[10px] font-bold border text-right shrink-0 ${
                              isUnassigned
                                ? 'bg-slate-900 text-slate-400 border-slate-700'
                                : 'bg-amber-900/20 text-amber-300 border-amber-600/30'
                            }`}>
                              {isUnassigned ? '--Not Assign--' : ord.productStatus}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                            <div>
                              <span className="text-slate-500 block text-[9px] uppercase">Sales</span>
                              <span className="text-amber-300 font-bold">{ord.salesPerson || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 block text-[9px] uppercase">Executive</span>
                              <span className="text-blue-300 font-bold">{ord.orderPerson || 'N/A'}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-500 block text-[9px] uppercase">DOD (Promised)</span>
                              <span className={`font-mono font-bold ${isToday ? 'text-amber-400' : 'text-slate-300'}`}>
                                {formatDateDDMM(ord.deliveryDate)} {isToday && '⭐'}
                              </span>
                            </div>
                          </div>

                          {ord.dailyRemarks && (
                            <div className="bg-[#181b22] px-2.5 py-1.5 rounded-lg text-[11px] text-slate-300 border border-slate-800/80">
                              <span className="text-purple-400 font-bold">Remarks: </span>{ord.dailyRemarks}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* DESKTOP TABLE FOR MASTER LIVE ORDERS */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300 min-w-[1000px]">
                    <thead className="bg-[#121419] text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="p-3 w-16">IMAGE</th>
                        <th className="p-3">Customer Name</th>
                        <th className="p-3">Order / Tag</th>
                        <th className="p-3">Sales Person</th>
                        <th className="p-3">Order Person</th>
                        <th className="p-3">DOD (Promised)</th>
                        <th className="p-3">Product Status</th>
                        <th className="p-3">Daily Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {sortedMasterLiveOrders.length === 0 ? (
                        <tr><td colSpan="8" className="p-6 text-center text-slate-500">No active live orders found.</td></tr>
                      ) : (
                        sortedMasterLiveOrders.map((ord, idx) => {
                          const rawStatus = ord.productStatus ? String(ord.productStatus).trim() : '';
                          const isUnassigned = !rawStatus || rawStatus === '' || rawStatus.toLowerCase().includes('not assign');
                          const isToday = extractDateOnly(ord.deliveryDate) === todayDateStr;
                          
                          return (
                            <tr key={idx} className={`hover:bg-[#111318]/50 ${isToday ? 'bg-amber-500/10 border-l-4 border-amber-500' : ''}`}>
                              <td className="p-3">
                                <DriveImage
                                  order={ord}
                                  size="w200"
                                  placeholderText="Item"
                                  onClick={() => setPreviewImage(formatDriveUrl(ord, 'w1600'))}
                                  className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shadow-md cursor-pointer hover:scale-105 transition-transform"
                                />
                              </td>
                              <td className="p-3 font-bold text-slate-100">{ord.customerName}</td>
                              <td className="p-3 text-amber-400 font-bold">{ord.orderSheetNo} ({ord.tagNumber})</td>
                              <td className="p-3 text-amber-300 font-medium">{ord.salesPerson}</td>
                              <td className="p-3 text-blue-300 font-medium">{ord.orderPerson}</td>
                              <td className="p-3 font-mono font-bold">
                                <span className={isToday ? 'text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30' : 'text-slate-300'}>
                                  {formatDateDDMM(ord.deliveryDate)} {isToday && '⭐ (TODAY)'}
                                </span>
                              </td>
                              <td className="p-3">
                                <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                                  isUnassigned 
                                    ? 'bg-slate-900 text-slate-400 border-slate-700' 
                                    : 'bg-amber-900/20 text-amber-300 border-amber-600/30'
                                }`}>
                                  {isUnassigned ? '--Not Assign--' : ord.productStatus}
                                </span>
                              </td>
                              <td className="p-3 text-slate-300 max-w-xs truncate">{ord.dailyRemarks || '--'}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* CUSTOMERS WITH ALL ITEMS "READY BUT BILL PENDING" */}
              <div id="bill-pending-section" className="bg-[#181b22] border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-black text-emerald-400 uppercase">
                    CUSTOMERS WITH ALL ITEMS "READY BUT BILL PENDING" ({billPendingCustomers.length})
                  </h4>
                  <span className="text-[10px] sm:text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-xl font-bold">
                    Sorted by Promised DOD ↑
                  </span>
                </div>

                <div className="md:hidden space-y-2.5">
                  {billPendingCustomers.length === 0 ? (
                    <p className="p-4 text-center text-slate-500 text-xs">No customers found with all items ready and bill pending.</p>
                  ) : (
                    billPendingCustomers.map((cust, idx) => {
                      const salesPersons = Array.from(new Set(cust.items.map(i => i.salesPerson).filter(Boolean))).join(', ');
                      const orderPersons = Array.from(new Set(cust.items.map(i => i.orderPerson).filter(Boolean))).join(', ');
                      const isToday = cust.earliestDod === todayDateStr;
                      return (
                        <div key={idx} className={`bg-[#111318] border rounded-xl p-3.5 space-y-2 text-xs ${isToday ? 'border-amber-500/50 bg-amber-500/5' : 'border-emerald-500/25'}`}>
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-bold text-emerald-300 text-sm">{cust.customerName}</h5>
                              <p className="font-mono text-slate-400 text-[11px]">{cust.contactNumber}</p>
                            </div>
                            <div className="text-right space-y-1">
                              <span className="block bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-lg text-[10px] font-bold">
                                {cust.items.length} Item(s)
                              </span>
                              <span className={`block font-mono text-[11px] font-bold ${isToday ? 'text-amber-400' : 'text-slate-300'}`}>
                                DOD: {cust.uniqueDodsDisplay} {isToday && '⭐'}
                              </span>
                            </div>
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                            <span>Sales: <strong className="text-amber-300">{salesPersons || 'N/A'}</strong></span>
                            <span>Exec: <strong className="text-blue-300">{orderPersons || 'N/A'}</strong></span>
                          </div>
                          <p className="text-[11px] text-amber-400 font-mono">
                            {cust.items.map(i => `${i.orderSheetNo} (${i.tagNumber})`).join(', ')}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300 min-w-[980px]">
                    <thead className="bg-[#121419] text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Customer Name</th>
                        <th className="p-3">Contact Number</th>
                        <th className="p-3">Sales Person</th>
                        <th className="p-3">Order Person</th>
                        <th className="p-3">Promised DOD ↑</th>
                        <th className="p-3">Total Items</th>
                        <th className="p-3">Order Sheets / Tags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {billPendingCustomers.length === 0 ? (
                        <tr><td colSpan="7" className="p-6 text-center text-slate-500">No customers found with all items ready and bill pending.</td></tr>
                      ) : (
                        billPendingCustomers.map((cust, idx) => {
                          const salesPersons = Array.from(new Set(cust.items.map(i => i.salesPerson).filter(Boolean))).join(', ');
                          const orderPersons = Array.from(new Set(cust.items.map(i => i.orderPerson).filter(Boolean))).join(', ');
                          const isToday = cust.earliestDod === todayDateStr;
                          return (
                            <tr key={idx} className={`hover:bg-[#111318]/50 ${isToday ? 'bg-amber-500/10 border-l-4 border-amber-500' : ''}`}>
                              <td className="p-3 font-bold text-emerald-300">{cust.customerName}</td>
                              <td className="p-3 font-mono">{cust.contactNumber}</td>
                              <td className="p-3 text-amber-300 font-medium">{salesPersons || 'N/A'}</td>
                              <td className="p-3 text-blue-300 font-medium">{orderPersons || 'N/A'}</td>
                              <td className="p-3 font-mono font-bold">
                                <span className={isToday ? 'text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30' : 'text-slate-300'}>
                                  {cust.uniqueDodsDisplay} {isToday && '⭐'}
                                </span>
                              </td>
                              <td className="p-3">{cust.items.length}</td>
                              <td className="p-3 text-amber-400 font-mono">
                                {cust.items.map(i => `${i.orderSheetNo} (${i.tagNumber})`).join(', ')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* CUSTOMERS WITH ALL ITEMS "PACKED" */}
              <div id="packed-section" className="bg-[#181b22] border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-black text-purple-400 uppercase">
                    CUSTOMERS WITH ALL ITEMS "PACKED" ({packedCustomers.length})
                  </h4>
                  <span className="text-[10px] sm:text-[11px] text-purple-300 bg-purple-500/10 border border-purple-500/20 px-2.5 py-1 rounded-xl font-bold">
                    Sorted by Promised DOD ↑
                  </span>
                </div>

                <div className="md:hidden space-y-2.5">
                  {packedCustomers.length === 0 ? (
                    <p className="p-4 text-center text-slate-500 text-xs">No customers found with all items packed.</p>
                  ) : (
                    packedCustomers.map((cust, idx) => {
                      const salesPersons = Array.from(new Set(cust.items.map(i => i.salesPerson).filter(Boolean))).join(', ');
                      const orderPersons = Array.from(new Set(cust.items.map(i => i.orderPerson).filter(Boolean))).join(', ');
                      const isToday = cust.earliestDod === todayDateStr;
                      return (
                        <div key={idx} className={`bg-[#111318] border rounded-xl p-3.5 space-y-2 text-xs ${isToday ? 'border-amber-500/50 bg-amber-500/5' : 'border-purple-500/25'}`}>
                          <div className="flex justify-between items-start">
                            <div>
                              <h5 className="font-bold text-purple-300 text-sm">{cust.customerName}</h5>
                              <p className="font-mono text-slate-400 text-[11px]">{cust.contactNumber}</p>
                            </div>
                            <div className="text-right space-y-1">
                              <span className="block bg-purple-500/15 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-lg text-[10px] font-bold">
                                {cust.items.length} Item(s)
                              </span>
                              <span className={`block font-mono text-[11px] font-bold ${isToday ? 'text-amber-400' : 'text-slate-300'}`}>
                                DOD: {cust.uniqueDodsDisplay} {isToday && '⭐'}
                              </span>
                            </div>
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                            <span>Sales: <strong className="text-amber-300">{salesPersons || 'N/A'}</strong></span>
                            <span>Exec: <strong className="text-blue-300">{orderPersons || 'N/A'}</strong></span>
                          </div>
                          <p className="text-[11px] text-amber-400 font-mono">
                            {cust.items.map(i => `${i.orderSheetNo} (${i.tagNumber})`).join(', ')}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300 min-w-[980px]">
                    <thead className="bg-[#121419] text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Customer Name</th>
                        <th className="p-3">Contact Number</th>
                        <th className="p-3">Sales Person</th>
                        <th className="p-3">Order Person</th>
                        <th className="p-3">Promised DOD ↑</th>
                        <th className="p-3">Total Items</th>
                        <th className="p-3">Order Sheets / Tags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {packedCustomers.length === 0 ? (
                        <tr><td colSpan="7" className="p-6 text-center text-slate-500">No customers found with all items packed.</td></tr>
                      ) : (
                        packedCustomers.map((cust, idx) => {
                          const salesPersons = Array.from(new Set(cust.items.map(i => i.salesPerson).filter(Boolean))).join(', ');
                          const orderPersons = Array.from(new Set(cust.items.map(i => i.orderPerson).filter(Boolean))).join(', ');
                          const isToday = cust.earliestDod === todayDateStr;
                          return (
                            <tr key={idx} className={`hover:bg-[#111318]/50 ${isToday ? 'bg-amber-500/10 border-l-4 border-amber-500' : ''}`}>
                              <td className="p-3 font-bold text-purple-300">{cust.customerName}</td>
                              <td className="p-3 font-mono">{cust.contactNumber}</td>
                              <td className="p-3 text-amber-300 font-medium">{salesPersons || 'N/A'}</td>
                              <td className="p-3 text-blue-300 font-medium">{orderPersons || 'N/A'}</td>
                              <td className="p-3 font-mono font-bold">
                                <span className={isToday ? 'text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30' : 'text-slate-300'}>
                                  {cust.uniqueDodsDisplay} {isToday && '⭐'}
                                </span>
                              </td>
                              <td className="p-3">{cust.items.length}</td>
                              <td className="p-3 text-amber-400 font-mono">
                                {cust.items.map(i => `${i.orderSheetNo} (${i.tagNumber})`).join(', ')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* MASTER LIST EXPORT MODAL */}
              {showMasterExportModal && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
                    <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                      <h3 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                        <Download className="w-4 h-4" /> Export Master List CSV
                      </h3>
                      <button onClick={() => setShowMasterExportModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-400">
                      Filter Master List export by Promised DOD, Salesperson, Order Executive, and Product Status (one consolidated row per customer).
                    </p>

                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-slate-300 font-semibold mb-1">Start Date (DOD)</label>
                          <input
                            type="date"
                            value={masterExportStartDate}
                            onChange={(e) => setMasterExportStartDate(e.target.value)}
                            className="w-full bg-[#111318] border border-slate-700 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-300 font-semibold mb-1">End Date (DOD)</label>
                          <input
                            type="date"
                            value={masterExportEndDate}
                            onChange={(e) => setMasterExportEndDate(e.target.value)}
                            className="w-full bg-[#111318] border border-slate-700 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Salesperson</label>
                        <select
                          value={masterExportSalesperson}
                          onChange={(e) => setMasterExportSalesperson(e.target.value)}
                          className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value="ALL" className="bg-[#181b22]">All Salespersons</option>
                          {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(s => (
                            <option key={s} value={s} className="bg-[#181b22]">{s}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Order Executive</label>
                        <select
                          value={masterExportExecutive}
                          onChange={(e) => setMasterExportExecutive(e.target.value)}
                          className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value="ALL" className="bg-[#181b22]">All Order Executives</option>
                          <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                          <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Product Status</label>
                        <select
                          value={masterExportStatus}
                          onChange={(e) => setMasterExportStatus(e.target.value)}
                          className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value="ALL" className="bg-[#181b22]">All Product Statuses</option>
                          <option value="Under Process" className="bg-[#181b22]">Under Process</option>
                          <option value="Ready but bill pending" className="bg-[#181b22]">Ready but bill pending</option>
                          <option value="Packed" className="bg-[#181b22]">Packed</option>
                          <option value="--Not Assign--" className="bg-[#181b22]">--Not Assign--</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => {
                          setMasterExportStartDate('');
                          setMasterExportEndDate('');
                          setMasterExportSalesperson('ALL');
                          setMasterExportExecutive('ALL');
                          setMasterExportStatus('ALL');
                          setShowMasterExportModal(false);
                        }}
                        className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleExportMasterListCSV}
                        className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow-md flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Download CSV
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'orders' && (
          <div className="space-y-5 sm:space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div 
                onClick={() => setFilterStatus('ALL')}
                className={`bg-[#181b22] border rounded-2xl p-3.5 sm:p-4 flex items-center justify-between shadow-xl cursor-pointer transition-all ${filterStatus === 'ALL' ? 'border-amber-500 bg-amber-500/5' : 'border-slate-800/90 hover:border-amber-500/50'}`}
              >
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Active</p>
                  <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                    {dynamicTotalActiveCount}
                  </h3>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Package className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>

              <div 
                onClick={() => setFilterStatus('Under Process')}
                className={`bg-[#181b22] border rounded-2xl p-3.5 sm:p-4 flex items-center justify-between shadow-xl cursor-pointer transition-all ${filterStatus === 'Under Process' ? 'border-amber-500 bg-amber-500/5' : 'border-slate-800/90 hover:border-amber-500/50'}`}
              >
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">Under Process</p>
                  <h3 className="text-xl sm:text-2xl font-black text-amber-400 mt-1">
                    {dynamicUnderProcessCount}
                  </h3>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>

              <div 
                onClick={() => setFilterStatus('Ready but bill pending')}
                className={`bg-[#181b22] border rounded-2xl p-3.5 sm:p-4 flex items-center justify-between shadow-xl cursor-pointer transition-all ${filterStatus === 'Ready but bill pending' ? 'border-emerald-500 bg-emerald-500/5' : 'border-slate-800/90 hover:border-emerald-500/50'}`}
              >
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">Bill Pending</p>
                  <h3 className="text-xl sm:text-2xl font-black text-emerald-400 mt-1">
                    {dynamicBillPendingCount}
                  </h3>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>

              <div 
                onClick={() => setFilterStatus('Packed')}
                className={`bg-[#181b22] border rounded-2xl p-3.5 sm:p-4 flex items-center justify-between shadow-xl cursor-pointer transition-all ${filterStatus === 'Packed' ? 'border-purple-500 bg-purple-500/5' : 'border-slate-800/90 hover:border-purple-500/50'}`}
              >
                <div>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">Packed</p>
                  <h3 className="text-xl sm:text-2xl font-black text-purple-400 mt-1">
                    {dynamicPackedCount}
                  </h3>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>
            </div>

            {/* SINGLE-LINE CLEAN ACTION & FILTER BAR */}
            <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-3 sm:p-3.5 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 shadow-2xl">
              <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setExportSalesperson(filterSalesperson);
                    setExportExecutive(filterExecutive);
                    setExportStatus(filterStatus);
                    setExportStartDate(filterStartDate);
                    setExportEndDate(filterEndDate);
                    setShowExportModal(true);
                  }}
                  className="bg-[#222630] hover:bg-[#2c3240] text-slate-300 border border-slate-700/80 font-semibold px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Export CSV
                </button>

                <button
                  onClick={() => setActiveTab('new-order')}
                  className="bg-gradient-to-r from-orange-500 via-amber-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-lg shadow-orange-500/20 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-slate-950 shrink-0" /> New Order
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-nowrap items-center gap-2 w-full xl:w-auto justify-end text-xs">
                <div className="relative sm:col-span-2 lg:w-44 xl:w-48 shrink-0">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search Order, Tag, Client..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700/80 rounded-xl pl-8 pr-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between gap-1 bg-[#111318] border border-slate-700/80 rounded-xl px-2.5 py-2 shrink-0">
                  <div className="flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-slate-400 text-[11px]">Sales:</span>
                  </div>
                  <select
                    value={filterSalesperson}
                    onChange={(e) => setFilterSalesperson(e.target.value)}
                    className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-[#181b22]">All</option>
                    {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(s => (
                      <option key={s} value={s} className="bg-[#181b22]">{s}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-1 bg-[#111318] border border-slate-700/80 rounded-xl px-2.5 py-2 shrink-0">
                  <span className="text-slate-400 text-[11px]">Desk:</span>
                  <select
                    value={filterExecutive}
                    onChange={(e) => setFilterExecutive(e.target.value)}
                    className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-[#181b22]">All</option>
                    <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                    <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-1 bg-[#111318] border border-slate-700/80 rounded-xl px-2.5 py-2 shrink-0">
                  <span className="text-slate-400 text-[11px]">Status:</span>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer max-w-[125px] truncate"
                  >
                    <option value="ALL" className="bg-[#181b22]">All</option>
                    <option value="Under Process" className="bg-[#181b22]">Under Process</option>
                    <option value="Ready but bill pending" className="bg-[#181b22]">Bill Pending</option>
                    <option value="Packed" className="bg-[#181b22]">Packed</option>
                    {isAdminUser && <option value="Delivered" className="bg-[#181b22]">Delivered</option>}
                    <option value="--Not Assign--" className="bg-[#181b22]">--Not Assign--</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex items-center justify-between gap-1.5 bg-[#111318] border border-slate-700/80 rounded-xl px-2.5 py-1.5 shrink-0">
                  <div className="flex items-center gap-1 shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-slate-400 text-[11px] whitespace-nowrap">DOD:</span>
                  </div>
                  <div className="flex items-center gap-1 flex-1 sm:flex-initial">
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                      title="Promised DOD From"
                      className="w-full sm:w-[110px] bg-[#181b22] border border-slate-700/80 rounded-lg px-1.5 py-0.5 text-[11px] text-amber-300 font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
                    />
                    <span className="text-slate-500 text-[10px]">-</span>
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                      title="Promised DOD To"
                      className="w-full sm:w-[110px] bg-[#181b22] border border-slate-700/80 rounded-lg px-1.5 py-0.5 text-[11px] text-amber-300 font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
                    />
                  </div>
                  {(filterStartDate || filterEndDate) && (
                    <button
                      onClick={() => {
                        setFilterStartDate('');
                        setFilterEndDate('');
                      }}
                      title="Clear DOD Filter"
                      className="text-slate-400 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* MOBILE CARD VIEW FOR ORDERS */}
            <div className="md:hidden space-y-3">
              {filteredOrders.length === 0 ? (
                <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-8 text-center text-slate-500 text-xs font-medium">
                  {loading ? (
                    <div className="flex items-center justify-center gap-2 text-amber-400">
                      <Clock className="w-4 h-4 animate-spin" /> Syncing with Google Sheets...
                    </div>
                  ) : (
                    'No orders found matching selected filters.'
                  )}
                </div>
              ) : (
                filteredOrders.map((order, idx) => {
                  const isAssigned = order.karigarName || (order.productStatus && !order.productStatus.includes('Not Assign') && order.productStatus !== '');
                  const productStatus = (order.productStatus || '').toLowerCase();
                  const karigarName = order.karigarName || order.KarigarName || 'Not Assigned';
                  const karigarDOD = order.karigarDod || order.karigarDOD || '';
                  const gWt = order['Gold Weight(g)'] || order.goldWeight;
                  const dWt = order['Diamond Weight(ct)'] || order.diamondWeight;
                  const adv = order.advanceAmount;

                  return (
                    <div key={idx} className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 space-y-3 shadow-xl">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <DriveImage
                            order={order}
                            size="w200"
                            onClick={() => setPreviewImage(formatDriveUrl(order, 'w1600'))}
                            className="w-14 h-14 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shadow-md shrink-0 cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-black text-amber-400">{order.orderSheetNo || `NJ-2026-00${idx + 1}`}</h4>
                              <span className="text-[11px] text-slate-400 font-mono">({order.tagNumber || 'NA'})</span>
                            </div>
                            <h5 className="text-sm font-bold text-slate-100 mt-0.5">{order.customerName}</h5>
                            <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              (order.orderType || '').toUpperCase() === 'CUSTOMIZATION IN PRODUCT'
                                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                                : (order.orderType || '').toUpperCase() === 'CLIENT REPAIR'
                                ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
                                : (order.orderType || '').toUpperCase().includes('HM PENDING')
                                ? 'bg-orange-600/30 text-orange-300 border border-orange-500/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            }`}>
                              {order.orderType || 'NEW'}
                            </span>
                          </div>
                        </div>

                        <button
                          disabled={!isAssigned || !isAuthorizedToEdit}
                          onClick={() => isAssigned && isAuthorizedToEdit && toggleOrderSwitch(order)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all shrink-0 ${
                            !isAssigned || !isAuthorizedToEdit
                              ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-not-allowed opacity-50'
                              : order.isOn
                              ? 'bg-[#13231f] border-emerald-500/40 text-emerald-400 cursor-pointer'
                              : 'bg-slate-900 border-slate-700 text-slate-500 cursor-pointer'
                          }`}
                        >
                          {isAssigned && order.isOn ? (
                            <>
                              <ToggleRight className="w-4 h-4 text-emerald-400" />
                              <span>ON</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="w-4 h-4 text-slate-500" />
                              <span>OFF</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="bg-[#111318] border border-slate-800/80 rounded-xl p-3 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200">{order.jewelleryItem || 'Necklace'} {order.purity && <span className="text-amber-300">({order.purity})</span>}</span>
                          <span className="text-[11px] font-mono text-emerald-400 font-bold">DOD: {formatDDMM(order.deliveryDate)}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-2 gap-y-0.5">
                          {gWt && <span>Gold: <strong className="text-amber-400">{gWt}g</strong></span>}
                          {dWt && <span>Dia: <strong className="text-amber-400">{dWt}ct</strong></span>}
                          {order.colorStone && <span>Stone: <strong className="text-cyan-300">{order.colorStone}</strong></span>}
                          {adv && <span>Adv: <strong className="text-emerald-400">₹{adv}</strong></span>}
                          {order.colorTone && <span>Tone: {order.colorTone}</span>}
                          {order.size && <span>Size: {order.size}</span>}
                        </div>
                        {(order.orderDescription || order.remarks) && (
                          <p className="text-[11px] text-slate-300 pt-1 border-t border-slate-800/80">
                            <span className="text-amber-400 font-semibold">Desc: </span>{order.orderDescription || order.remarks}
                          </p>
                        )}
                        {order.dailyRemarks && (
                          <p className="text-[11px] text-slate-300 pt-1 border-t border-slate-800/80">
                            <span className="text-purple-400 font-semibold">Remarks: </span>{order.dailyRemarks}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] px-1">
                        <span className="text-amber-400 font-bold">Sales: {order.salesPerson || 'Sohil'}</span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#232d42] text-blue-300 border border-blue-500/30 font-bold">
                          Desk: {order.orderPerson || 'Amardeep'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-800 items-stretch">
                        {!isAssigned || productStatus.includes('not assign') || productStatus === '' ? (
                          <button
                            onClick={() => {
                              if (!isAuthorizedToEdit) {
                                alert("🔒 Restricted: Please login as Admin or Order Desk to place orders.");
                                return;
                              }
                              setSelectedOrderForKarigar(order);
                            }}
                            className={`h-10 w-full px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                              isAuthorizedToEdit
                                ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                                : 'text-slate-500 bg-slate-900 border-slate-800 opacity-70'
                            }`}
                          >
                            Place Order
                          </button>
                        ) : productStatus.includes('ready but bill pending') || productStatus.includes('bill pending') ? (
                          <div
                            title={`Received (${karigarName})`}
                            className="h-10 w-full px-2.5 rounded-xl bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-[11px] font-bold flex items-center justify-center text-center"
                          >
                            <span className="truncate">Received ({karigarName})</span>
                          </div>
                        ) : productStatus.includes('packed') || productStatus.includes('dispatch') ? (
                          <div className="h-10 w-full px-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold flex items-center justify-center text-center">
                            <span className="truncate">Ready to Dispatch</span>
                          </div>
                        ) : (
                          <div
                            title={`${karigarName}${karigarDOD ? ` (${formatDDMM(karigarDOD)})` : ''}`}
                            className="h-10 w-full px-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold flex items-center justify-center text-center"
                          >
                            <span className="truncate">
                              {karigarName} {karigarDOD && `(${formatDDMM(karigarDOD)})`}
                            </span>
                          </div>
                        )}

                        {isAssigned && order.isOn && isAuthorizedToEdit ? (
                          <div className="relative h-10 w-full">
                            <select
                              value={order.productStatus || 'Under Process'}
                              onChange={(e) => handleStatusChange(order, e.target.value)}
                              className="h-10 w-full appearance-none pl-2.5 pr-6 rounded-xl text-[11px] font-bold cursor-pointer border focus:outline-none bg-amber-900/30 text-amber-300 border-amber-600/40 text-center truncate"
                            >
                              <option value="Under Process" className="bg-[#181b22] text-amber-300">Under Process</option>
                              <option value="Ready but bill pending" className="bg-[#181b22] text-emerald-300">Ready but bill pending</option>
                              <option value="Packed" className="bg-[#181b22] text-purple-300">Packed</option>
                              {isAdminUser && <option value="Delivered" className="bg-[#181b22] text-blue-300">Delivered</option>}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-amber-300 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                          </div>
                        ) : (
                          <div className={`h-10 w-full px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center text-center ${
                            !isAssigned || order.productStatus === '' || order.productStatus.includes('Not Assign')
                              ? 'bg-slate-900/60 text-slate-400 border-slate-700/60'
                              : (order.productStatus || '').toLowerCase() === 'packed'
                              ? 'bg-purple-900/20 text-purple-300 border-purple-600/30'
                              : (order.productStatus || '').toLowerCase().includes('bill pending')
                              ? 'bg-emerald-900/20 text-emerald-300 border-emerald-600/30'
                              : (order.productStatus || '').toLowerCase() === 'delivered'
                              ? 'bg-blue-900/20 text-blue-300 border-blue-600/30'
                              : 'bg-amber-900/20 text-amber-300 border-amber-600/30'
                          }`}>
                            <span className="truncate">
                              {isAssigned && order.productStatus && !order.productStatus.includes('Not Assign') ? order.productStatus : '--Not Assign--'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* DESKTOP TABLE VIEW FOR ORDERS */}
            <div className="hidden md:block bg-[#181b22] border border-slate-800/90 rounded-2xl overflow-x-auto shadow-2xl">
              <table className="w-full text-left text-xs text-slate-300 border-collapse min-w-[950px]">
                <thead className="bg-[#121419] text-amber-500/90 uppercase font-black tracking-wider border-b border-slate-800 text-[11px]">
                  <tr>
                    <th className="p-4 w-20">IMAGE</th>
                    <th className="p-4">ORDER SHEET / TAG</th>
                    <th className="p-4">CUSTOMER & SALES</th>
                    <th className="p-4">JEWELLERY SPECS</th>
                    <th className="p-4">ORDER EXECUTIVE</th>
                    <th className="p-4">PLACE ORDER ➔</th>
                    <th className="p-4 text-center">ON/OFF</th>
                    <th className="p-4">PRODUCT STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="p-12 text-center text-slate-500 text-sm font-medium">
                        {loading ? (
                          <div className="flex items-center justify-center gap-2 text-amber-400">
                            <Clock className="w-4 h-4 animate-spin" /> Syncing with Google Sheets...
                          </div>
                        ) : (
                          'No orders found matching selected filters.'
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order, idx) => {
                      const isAssigned = order.karigarName || (order.productStatus && !order.productStatus.includes('Not Assign') && order.productStatus !== '');
                      return (
                        <tr key={idx} className="hover:bg-[#20242e]/60 transition-all group">
                          <td className="p-4">
                            <DriveImage
                              order={order}
                              size="w200"
                              onClick={() => setPreviewImage(formatDriveUrl(order, 'w1600'))}
                              className="w-14 h-14 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shadow-md group-hover:scale-105 transition-transform cursor-pointer"
                            />
                          </td>

                          <td className="p-4 space-y-1">
                            <h4 className="text-sm font-black text-amber-400 tracking-wide">
                              {order.orderSheetNo || `NJ-2026-00${idx + 1}`}
                            </h4>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {order.tagNumber || 'TAG-8821'}
                            </p>
                            <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              (order.orderType || '').toUpperCase() === 'CUSTOMIZATION IN PRODUCT'
                                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40'
                                : (order.orderType || '').toUpperCase() === 'CLIENT REPAIR'
                                ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
                                : (order.orderType || '').toUpperCase().includes('HM PENDING')
                                ? 'bg-orange-600/30 text-orange-300 border border-orange-500/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            }`}>
                              {order.orderType || 'NEW'}
                            </span>
                          </td>

                          <td className="p-4 space-y-0.5">
                            <h4 className="text-sm font-bold text-slate-100">
                              {order.customerName || 'Sanjay Agarwal'}
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              {order.contactNumber || '+91 98765 12345'}
                            </p>
                            <p className="text-[11px] font-bold text-amber-400/90 pt-0.5">
                              Sales: {order.salesPerson || 'Sohil'}
                            </p>
                            <p className="text-[11px] font-mono text-emerald-400 font-bold">
                              Promised DOD: {formatDDMM(order.deliveryDate)}
                            </p>
                          </td>

                          <td className="p-4 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-200 text-sm">{order.jewelleryItem || 'Necklace'}</span>
                              {order.purity && <span className="text-[11px] font-black text-amber-300">({order.purity})</span>}
                            </div>
                            <div className="text-[11px] text-slate-300 space-x-1">
                              {(() => {
                                const gWt = order['Gold Weight(g)'] || order.goldWeight;
                                const dWt = order['Diamond Weight(ct)'] || order.diamondWeight;
                                const adv = order.advanceAmount;
                                return (
                                  <>
                                    {gWt && <span>Gold: <strong className="text-amber-400 font-bold">{gWt}g</strong></span>}
                                    {gWt && dWt && <span className="text-slate-600">|</span>}
                                    {dWt && <span>Dia: <strong className="text-amber-400 font-bold">{dWt}ct</strong></span>}
                                    {order.colorStone && <><br /><span>Color Stone: <strong className="text-cyan-300 font-bold">{order.colorStone}</strong></span></>}
                                    {adv && <><br /><span>Adv: <strong className="text-emerald-400 font-bold">₹{adv}</strong></span></>}
                                  </>
                                );
                              })()}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {order.colorTone || ''} {order.size ? `| Size: ${order.size}` : ''}
                            </p>
                            
                            <div className="mt-1 text-xs text-amber-300/90 pt-1 border-t border-slate-800 break-words whitespace-normal max-w-[280px]">
                              <span className="font-medium text-amber-400">ORDER DESCRIPTION - </span>
                              <span className="text-gray-300">{order.orderDescription || order.remarks || '--'}</span>
                            </div>

                            <div className="mt-1 text-xs text-purple-300/90 pt-1 border-t border-slate-800/60 break-words whitespace-normal max-w-[280px]">
                              <span className="font-medium text-purple-400">DAILY REMARKS - </span>
                              <span className="text-gray-300">{order.dailyRemarks || '--'}</span>
                            </div>
                          </td>

                          <td className="p-4">
                            <span className="px-3 py-1.5 rounded-xl bg-[#232d42] text-blue-300 border border-blue-500/30 text-xs font-bold inline-block">
                              {order.orderPerson || 'Amardeep'}
                            </span>
                          </td>

                          <td className="p-4">
                            {(() => {
                              const productStatus = (order.productStatus || "").toLowerCase();
                              const karigarName = order.karigarName || order.KarigarName || "Not Assigned";
                              const karigarDOD = order.karigarDod || order.karigarDOD || "";

                              if (!isAssigned || productStatus.includes('not assign') || productStatus === '') {
                                return (
                                  <button
                                    onClick={() => {
                                      if (!isAuthorizedToEdit) {
                                        alert("🔒 Restricted: Please login as Admin or Order Desk to place orders.");
                                        return;
                                      }
                                      setSelectedOrderForKarigar(order);
                                    }}
                                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1 cursor-pointer ${
                                      isAuthorizedToEdit
                                        ? 'text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30'
                                        : 'text-slate-500 bg-slate-900 border-slate-800 opacity-70'
                                    }`}
                                  >
                                    Place order
                                  </button>
                                );
                              } else if (productStatus.includes("ready but bill pending") || productStatus.includes("bill pending")) {
                                return (
                                  <div className="px-3 py-1.5 rounded-xl bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-xs font-bold text-center">
                                    Received from Karigar<br />
                                    <span className="text-[10px] font-normal opacity-90">{karigarName}</span>
                                  </div>
                                );
                              } else if (productStatus.includes("packed") || productStatus.includes("dispatch")) {
                                return (
                                  <div className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-xs font-bold text-center">
                                    Ready to Dispatch
                                  </div>
                                );
                              } else {
                                return (
                                  <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold text-center">
                                    Assigned to Karigar<br />
                                    <span className="text-[10px] font-normal opacity-90">{karigarName}</span>
                                    {karigarDOD && <><br /><span className="text-[10px] font-normal opacity-95">DOD: {formatDDMM(karigarDOD)}</span></>}
                                  </div>
                                );
                              }
                            })()}
                          </td>

                          <td className="p-4 text-center">
                            <button
                              disabled={!isAssigned || !isAuthorizedToEdit}
                              onClick={() => isAssigned && isAuthorizedToEdit && toggleOrderSwitch(order)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                                !isAssigned || !isAuthorizedToEdit
                                  ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-not-allowed opacity-50'
                                  : order.isOn
                                  ? 'bg-[#13231f] border-emerald-500/40 text-emerald-400 cursor-pointer'
                                  : 'bg-slate-900 border-slate-700 text-slate-500 cursor-pointer'
                              }`}
                            >
                              {isAssigned && order.isOn ? (
                                <>
                                  <ToggleRight className="w-4 h-4 text-emerald-400" />
                                  <span>ON</span>
                                </>
                              ) : (
                                <>
                                  <ToggleLeft className="w-4 h-4 text-slate-500" />
                                  <span>OFF</span>
                                </>
                              )}
                            </button>
                          </td>

                          <td className="p-4">
                            {isAssigned && order.isOn && isAuthorizedToEdit ? (
                              <select
                                value={order.productStatus || 'Under Process'}
                                onChange={(e) => handleStatusChange(order, e.target.value)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border focus:outline-none bg-amber-900/30 text-amber-300 border-amber-600/40"
                              >
                                <option value="Under Process" className="bg-[#181b22] text-amber-300">Under Process</option>
                                <option value="Ready but bill pending" className="bg-[#181b22] text-emerald-300">Ready but bill pending</option>
                                <option value="Packed" className="bg-[#181b22] text-purple-300">Packed</option>
                                {isAdminUser && <option value="Delivered" className="bg-[#181b22] text-blue-300">Delivered</option>}
                              </select>
                            ) : (
                              <span className={`text-xs font-bold px-2.5 py-1 rounded-xl border whitespace-nowrap inline-block ${
                                !isAssigned || order.productStatus === '' || order.productStatus.includes('Not Assign')
                                  ? 'bg-slate-900/60 text-slate-400 border-slate-700/60'
                                  : (order.productStatus || '').toLowerCase() === 'packed'
                                  ? 'bg-purple-900/20 text-purple-300 border-purple-600/30'
                                  : (order.productStatus || '').toLowerCase().includes('bill pending')
                                  ? 'bg-emerald-900/20 text-emerald-300 border-emerald-600/30'
                                  : (order.productStatus || '').toLowerCase() === 'delivered'
                                  ? 'bg-blue-900/20 text-blue-300 border-blue-600/30'
                                  : 'bg-amber-900/20 text-amber-300 border-amber-600/30'
                              }`}>
                                {isAssigned && order.productStatus && !order.productStatus.includes('Not Assign') ? order.productStatus : '--Not Assign--'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'off-orders' && (
          <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-400 flex items-center gap-2">
                  <PowerOff className="w-5 h-5" /> OFF Orders List
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Review all orders with the toggle currently turned OFF.</p>
              </div>

              <div className="grid grid-cols-2 sm:flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
                <div className="flex items-center justify-between gap-1.5 bg-[#111318] border border-slate-700/80 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-slate-400">Sales:</span>
                  </div>
                  <select
                    value={offOrdersSalesFilter}
                    onChange={(e) => setOffOrdersSalesFilter(e.target.value)}
                    className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-[#181b22]">All</option>
                    {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(s => (
                      <option key={s} value={s} className="bg-[#181b22]">{s}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-1.5 bg-[#111318] border border-slate-700/80 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">Exec:</span>
                  <select
                    value={offOrdersExecutiveFilter}
                    onChange={(e) => setOffOrdersExecutiveFilter(e.target.value)}
                    className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-[#181b22]">All</option>
                    <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                    <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                  </select>
                </div>

                <span className="col-span-2 text-center px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-xs font-bold whitespace-nowrap">
                  Total OFF Orders: {offOrders.length}
                </span>
              </div>
            </div>

            {/* MOBILE CARD VIEW FOR OFF ORDERS */}
            <div className="md:hidden space-y-3">
              {offOrders.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs font-medium">
                  No OFF orders found for selected filters.
                </div>
              ) : (
                offOrders.map((order, idx) => {
                  const isAssigned = order.karigarName || (order.productStatus && !order.productStatus.includes('Not Assign') && order.productStatus !== '');
                  const gWt = order['Gold Weight(g)'] || order.goldWeight;
                  const dWt = order['Diamond Weight(ct)'] || order.diamondWeight;
                  const adv = order.advanceAmount;

                  return (
                    <div key={idx} className="bg-[#111318] border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <DriveImage
                            order={order}
                            size="w200"
                            onClick={() => setPreviewImage(formatDriveUrl(order, 'w1600'))}
                            className="w-14 h-14 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shadow-md shrink-0 cursor-pointer"
                          />
                          <div>
                            <h4 className="text-sm font-black text-amber-400">
                              {order.orderSheetNo} <span className="text-xs text-slate-400 font-mono">({order.tagNumber})</span>
                            </h4>
                            <h5 className="text-sm font-bold text-slate-100">{order.customerName}</h5>
                            <p className="text-[11px] font-bold text-amber-400">Sales: {order.salesPerson}</p>
                          </div>
                        </div>

                        <button
                          disabled={!isAssigned || !isAuthorizedToEdit}
                          onClick={() => isAssigned && isAuthorizedToEdit && toggleOrderSwitch(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-slate-900 border-slate-700 text-slate-500 cursor-pointer shrink-0"
                        >
                          <ToggleLeft className="w-4 h-4 text-slate-500" />
                          <span>OFF</span>
                        </button>
                      </div>

                      <div className="bg-[#181b22] border border-slate-800/80 rounded-xl p-3 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-bold text-slate-200">{order.jewelleryItem || 'Necklace'} {order.purity && `(${order.purity})`}</span>
                          <span className="text-[11px] font-mono text-emerald-400 font-bold">DOD: {formatDDMM(order.deliveryDate)}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 flex flex-wrap gap-2">
                          {gWt && <span>Gold: <strong className="text-amber-400">{gWt}g</strong></span>}
                          {dWt && <span>Dia: <strong className="text-amber-400">{dWt}ct</strong></span>}
                          {order.colorStone && <span>Stone: <strong className="text-cyan-300">{order.colorStone}</strong></span>}
                          {adv && <span>Adv: <strong className="text-emerald-400">₹{adv}</strong></span>}
                        </div>
                        {(order.orderDescription || order.remarks) && (
                          <p className="text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                            <span className="text-amber-400 font-semibold">Desc: </span>{order.orderDescription || order.remarks}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="px-2.5 py-1 rounded-lg bg-[#232d42] text-blue-300 border border-blue-500/30 text-[11px] font-bold">
                          Desk: {order.orderPerson || 'Amardeep'}
                        </span>

                        {!isAssigned ? (
                          <button
                            onClick={() => {
                              if (!isAuthorizedToEdit) {
                                alert("🔒 Restricted: Please login as Admin or Order Desk to place orders.");
                                return;
                              }
                              setSelectedOrderForKarigar(order);
                            }}
                            className={`text-xs font-bold px-3.5 py-2 rounded-xl border transition-all cursor-pointer ${
                              isAuthorizedToEdit
                                ? 'text-amber-400 bg-amber-500/10 border-amber-500/30'
                                : 'text-slate-500 bg-slate-900 border-slate-800 opacity-70'
                            }`}
                          >
                            Place Order
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/30 inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Assigned
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* DESKTOP TABLE VIEW FOR OFF ORDERS */}
            <div className="hidden md:block bg-[#181b22] border border-slate-800/90 rounded-2xl overflow-x-auto shadow-2xl">
              <table className="w-full text-left text-xs text-slate-300 border-collapse min-w-[950px]">
                <thead className="bg-[#121419] text-amber-500/90 uppercase font-black tracking-wider border-b border-slate-800 text-[11px]">
                  <tr>
                    <th className="p-4 w-20">IMAGE</th>
                    <th className="p-4">ORDER SHEET / TAG</th>
                    <th className="p-4">CUSTOMER & SALES</th>
                    <th className="p-4">JEWELLERY SPECS</th>
                    <th className="p-4">ORDER EXECUTIVE</th>
                    <th className="p-4">PLACE ORDER ➔</th>
                    <th className="p-4 text-center">ON/OFF TOGGLE</th>
                    <th className="p-4">PRODUCT STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {offOrders.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="p-12 text-center text-slate-500 text-sm font-medium">
                        No OFF orders found for selected filters.
                      </td>
                    </tr>
                  ) : (
                    offOrders.map((order, idx) => {
                      const isAssigned = order.karigarName || (order.productStatus && !order.productStatus.includes('Not Assign') && order.productStatus !== '');
                      return (
                        <tr key={idx} className="hover:bg-[#20242e]/60 transition-all group">
                          <td className="p-4">
                            <DriveImage
                              order={order}
                              size="w200"
                              onClick={() => setPreviewImage(formatDriveUrl(order, 'w1600'))}
                              className="w-14 h-14 rounded-xl object-cover bg-slate-900 border border-slate-700/60 shadow-md cursor-pointer"
                            />
                          </td>
                          <td className="p-4 space-y-1">
                            <h4 className="text-sm font-black text-amber-400">{order.orderSheetNo}</h4>
                            <p className="text-[10px] text-slate-400 font-mono">{order.tagNumber}</p>
                          </td>
                          <td className="p-4 space-y-0.5">
                            <h4 className="text-sm font-bold text-slate-100">{order.customerName}</h4>
                            <p className="text-[11px] text-slate-400">{order.contactNumber}</p>
                            <p className="text-[11px] font-bold text-amber-400">Sales: {order.salesPerson}</p>
                            <p className="text-[11px] font-mono text-emerald-400 font-bold">
                              Promised DOD: {formatDDMM(order.deliveryDate)}
                            </p>
                          </td>
                          <td className="p-4 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-200 text-sm">{order.jewelleryItem || 'Necklace'}</span>
                              {order.purity && <span className="text-[11px] font-black text-amber-300">({order.purity})</span>}
                            </div>
                            <div className="text-[11px] text-slate-300 space-x-1">
                              {(() => {
                                const gWt = order['Gold Weight(g)'] || order.goldWeight;
                                const dWt = order['Diamond Weight(ct)'] || order.diamondWeight;
                                const adv = order.advanceAmount;
                                return (
                                  <>
                                    {gWt && <span>Gold: <strong className="text-amber-400 font-bold">{gWt}g</strong></span>}
                                    {gWt && dWt && <span className="text-slate-600">|</span>}
                                    {dWt && <span>Dia: <strong className="text-amber-400 font-bold">{dWt}ct</strong></span>}
                                    {order.colorStone && <><br /><span>Color Stone: <strong className="text-cyan-300 font-bold">{order.colorStone}</strong></span></>}
                                    {adv && <><br /><span>Adv: <strong className="text-emerald-400 font-bold">₹{adv}</strong></span></>}
                                  </>
                                );
                              })()}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {order.colorTone || ''} {order.size ? `| Size: ${order.size}` : ''}
                            </p>
                            
                            <div className="mt-1 text-xs text-amber-300/90 pt-1 border-t border-slate-800 break-words whitespace-normal max-w-[280px]">
                              <span className="font-medium text-amber-400">ORDER DESCRIPTION - </span>
                              <span className="text-gray-300">{order.orderDescription || order.remarks || '--'}</span>
                            </div>

                            <div className="mt-1 text-xs text-purple-300/90 pt-1 border-t border-slate-800/60 break-words whitespace-normal max-w-[280px]">
                              <span className="font-medium text-purple-400">DAILY REMARKS - </span>
                              <span className="text-gray-300">{order.dailyRemarks || '--'}</span>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className="px-3 py-1.5 rounded-xl bg-[#232d42] text-blue-300 border border-blue-500/30 text-xs font-bold inline-block">
                              {order.orderPerson || 'Amardeep'}
                            </span>
                          </td>
                          <td className="p-4">
                            {!isAssigned ? (
                              <button
                                onClick={() => {
                                  if (!isAuthorizedToEdit) {
                                    alert("🔒 Restricted: Please login as Admin or Order Desk to place orders.");
                                    return;
                                  }
                                  setSelectedOrderForKarigar(order);
                                }}
                                className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1 cursor-pointer ${
                                  isAuthorizedToEdit
                                    ? 'text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30'
                                    : 'text-slate-500 bg-slate-900 border-slate-800 opacity-70'
                                }`}
                              >
                                Place order
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/30 inline-flex items-center gap-1.5 select-none cursor-default">
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Assigned to Karigar</span>
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <button
                              disabled={!isAssigned || !isAuthorizedToEdit}
                              onClick={() => isAssigned && isAuthorizedToEdit && toggleOrderSwitch(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border bg-slate-900 border-slate-700 text-slate-500 cursor-pointer"
                            >
                              <ToggleLeft className="w-4 h-4 text-slate-500" />
                              <span>OFF</span>
                            </button>
                          </td>
                          <td className="p-4">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-xl border whitespace-nowrap inline-block ${
                              !isAssigned || order.productStatus === '' || order.productStatus.includes('Not Assign')
                                ? 'bg-slate-900/60 text-slate-400 border-slate-700/60'
                                : (order.productStatus || '').toLowerCase() === 'packed'
                                ? 'bg-purple-900/20 text-purple-300 border-purple-600/30'
                                : (order.productStatus || '').toLowerCase().includes('bill pending')
                                ? 'bg-emerald-900/20 text-emerald-300 border-emerald-600/30'
                                : (order.productStatus || '').toLowerCase() === 'delivered'
                                ? 'bg-blue-900/20 text-blue-300 border-blue-600/30'
                                : 'bg-amber-900/20 text-amber-300 border-amber-600/30'
                            }`}>
                              {isAssigned && order.productStatus && !order.productStatus.includes('Not Assign') ? order.productStatus : '--Not Assign--'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-4 gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-400 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" /> Order Book & Active Gap Audit
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Detects skipped blank pages only within active entry ranges (ignoring unreached future pages).
                </p>
              </div>
              <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-[11px] sm:text-xs font-bold">
                Smart Range Inspection Active
              </span>
            </div>

            <div className="bg-[#111318] border border-slate-700/80 rounded-2xl p-4 space-y-3 shadow-xl">
              <label className="block text-xs font-bold text-amber-400 uppercase">Search Order Sheet Number in Book Records</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Enter Order Sheet Number (e.g. 8160)..."
                    value={auditSearchSheetNo}
                    onChange={(e) => setAuditSearchSheetNo(e.target.value)}
                    className="w-full bg-[#181b22] border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                {auditSearchSheetNo && (
                  <button
                    onClick={() => setAuditSearchSheetNo('')}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {auditSearchSheetNo.trim() !== '' && (() => {
                const searchNum = parseInt(auditSearchSheetNo.trim(), 10);
                if (isNaN(searchNum)) {
                  return <p className="text-xs text-red-400">Please enter a valid numeric order sheet number.</p>;
                }

                const matchedBookOwners = [];
                const bookRangesData = [
                  { name: 'Yogita', books: [{ start: 8151, end: 8225 }, { start: 7476, end: 7550 }, { start: 7776, end: 7850 }] },
                  { name: 'Hema', books: [{ start: 8226, end: 8300 }, { start: 7776, end: 7850 }] },
                  { name: 'Sohil', books: [{ start: 7626, end: 7700 }] },
                  { name: 'Mohit', books: [{ start: 7551, end: 7625 }] },
                  { name: 'Akansha', books: [{ start: 8451, end: 8525 }, { start: 7701, end: 7775 }, { start: 7251, end: 7325 }, { start: 8301, end: 8375 }] },
                  { name: 'Deepika', books: [{ start: 8526, end: 8600 }] },
                  { name: 'Ziya', books: [{ start: 7101, end: 7175 }] }
                ];

                bookRangesData.forEach(person => {
                  person.books.forEach(b => {
                    if (searchNum >= b.start && searchNum <= b.end) {
                      matchedBookOwners.push({ name: person.name, range: `${b.start} - ${b.end}` });
                    }
                  });
                });

                const foundOrders = orders.filter(o => String(o.orderSheetNo || '').trim() === String(searchNum));

                return (
                  <div className="mt-3 p-3.5 bg-[#181b22] border border-slate-700 rounded-xl space-y-2 text-xs">
                    <p className="font-bold text-amber-300">Search Results for Order Sheet #{searchNum}:</p>
                    
                    {matchedBookOwners.length > 0 ? (
                      <div className="text-emerald-400 font-semibold">
                        ✓ Found in <strong className="text-amber-300 uppercase">{matchedBookOwners.map(m => `${m.name} (Range: ${m.range})`).join(', ')}</strong> ORDER FILE.
                      </div>
                    ) : (
                      <div className="text-red-400 font-bold">
                        ❌ OTHER NO ORDER FILE FIND / NOT FOUND IN ANY ORDER BOOK FILE RECORD.
                      </div>
                    )}

                    {foundOrders.length > 0 ? (
                      <div className="text-slate-300 pt-1 border-t border-slate-800">
                        <span className="font-bold text-amber-400">System Entry Found:</span> Entered by sales person <strong className="text-white">{foundOrders[0].salesPerson}</strong> for customer <strong className="text-white">{foundOrders[0].customerName}</strong> (Item: {foundOrders[0].jewelleryItem}, Status: {foundOrders[0].productStatus || '--Not Assign--'})
                      </div>
                    ) : (
                      <div className="text-slate-400 italic pt-1 border-t border-slate-800">
                        No active database entry found for this sheet number yet.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(orderBookAudits).map(([name, data], idx) => (
                <div key={idx} className="bg-[#111318] border border-slate-800 rounded-2xl p-4 space-y-3 shadow-xl">
                  <div className="flex flex-wrap justify-between items-center gap-1.5">
                    <h4 className="text-sm font-black text-slate-100">{name}</h4>
                    <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                      Range: {data.expectedRange}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[#181b22] p-2.5 rounded-xl border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">LAST ENTERED PAGE</span>
                      <strong className="text-amber-400 text-sm">#{data.maxEntered || 'None'}</strong>
                    </div>
                    <div className="bg-[#181b22] p-2.5 rounded-xl border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">SKIPPED GAPS FOUND</span>
                      <strong className={data.skippedPages.length > 0 ? 'text-red-400 text-sm' : 'text-emerald-400 text-sm'}>
                        {data.skippedPages.length} pages
                      </strong>
                    </div>
                  </div>

                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 space-y-1">
                    <span className="text-[11px] font-bold text-emerald-400 block">Entered Page Numbers Found in System:</span>
                    <p className="text-xs font-mono text-slate-300 max-h-20 overflow-y-auto">
                      {data.enteredPages.length > 0 ? data.enteredPages.join(', ') : 'None entered yet'}
                    </p>
                  </div>

                  {data.skippedPages.length > 0 ? (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 space-y-1">
                      <span className="text-[11px] font-bold text-red-400 block">⚠️ Skipped Gap Pages (Blank pages before last entry #{data.maxEntered}):</span>
                      <p className="text-xs font-mono text-slate-300 max-h-20 overflow-y-auto">
                        {data.skippedPages.join(', ')}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2.5 text-center text-xs font-bold text-emerald-400">
                      ✨ No Gaps! All pages up to #{data.maxEntered} are filled properly.
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'crm' && (
          <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5 sm:space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-400 flex items-center gap-2">
                  <Users className="w-5 h-5" /> Client Directory & CRM History
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Manage customer profiles, contact numbers, and complete order histories.</p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto justify-end">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search client by name or number..."
                    value={crmSearchQuery}
                    onChange={(e) => setCrmSearchQuery(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700/80 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <span className="text-center px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-xs font-bold whitespace-nowrap">
                  Clients: {filteredUniqueCustomers.length} / {uniqueCustomers.length}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {filteredUniqueCustomers.length === 0 ? (
                <div className="col-span-3 py-12 text-center text-slate-500 text-sm font-medium">
                  No clients found matching "{crmSearchQuery}".
                </div>
              ) : (
                filteredUniqueCustomers.map((client, idx) => (
                  <div key={idx} className="bg-[#111318] border border-slate-800/90 rounded-2xl p-4 space-y-3 shadow-xl hover:border-amber-500/40 transition-all">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-sm font-black text-slate-100">{client.customerName}</h4>
                        <p className="text-xs text-amber-400 font-mono mt-0.5">{client.contactNumber}</p>
                      </div>
                      <span className="px-2 py-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 rounded-lg text-[10px] font-bold">
                        {client.ordersCount} Order(s)
                      </span>
                    </div>

                    <div className="text-xs text-slate-400 space-y-1">
                      <p>Associated Sales: <strong className="text-slate-200">{Array.from(client.salesPersons).join(', ')}</strong></p>
                    </div>

                    <button
                      onClick={() => setSelectedCustomerCRM(client)}
                      className="w-full mt-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold py-2.5 rounded-xl text-xs transition-all shadow-md cursor-pointer"
                    >
                      View Client Purchase History
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'new-order' && (
          <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 sm:p-6 max-w-4xl mx-auto shadow-2xl">
            <div className="border-b border-slate-800 pb-4 mb-5 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-black text-amber-400 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6" /> Sales Order Intake
              </h2>
              <p className="text-xs text-slate-400 mt-1">Sales team can enter new customer orders directly from mobile or desktop.</p>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Sales Person Name *</label>
                  <select
                    required
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 cursor-pointer"
                    value={formData.salesPerson}
                    onChange={(e) => setFormData({ ...formData, salesPerson: e.target.value })}
                  >
                    <option value="" disabled>Select Salesperson</option>
                    {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Order Support Person *</label>
                  <select
                    required
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 cursor-pointer"
                    value={formData.orderPerson}
                    onChange={(e) => setFormData({ ...formData, orderPerson: e.target.value })}
                  >
                    <option value="" disabled>Select Executive</option>
                    <option value="Amardeep">Amardeep</option>
                    <option value="Gautam">Gautam</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Order Type *</label>
                  <select
                    required
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 cursor-pointer"
                    value={formData.orderType}
                    onChange={(e) => setFormData({ ...formData, orderType: e.target.value })}
                  >
                    <option value="" disabled>Select Order Type</option>
                    <option value="NEW">NEW</option>
                    <option value="AS IT IS (HM PENDING) NO CHANGE">AS IT IS (HM PENDING) NO CHANGE</option>
                    <option value="CLIENT REPAIR">CLIENT REPAIR</option>
                    <option value="CUSTOMIZATION IN PRODUCT">CUSTOMIZATION IN PRODUCT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter customer name"
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Number</label>
                  <input
                    type="text"
                    placeholder="Enter contact number"
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Order Sheet Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NJ-2026-004"
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.orderSheetNo}
                    onChange={(e) => setFormData({ ...formData, orderSheetNo: e.target.value })}
                  />
                </div>
              </div>

              <div className="p-4 bg-[#111318] border border-slate-800/80 rounded-xl space-y-3">
                <label className="block text-xs font-bold text-amber-400 uppercase">
                  📷 PRODUCT PHOTO CAPTURE / UPLOAD *
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex-1 sm:flex-initial justify-center cursor-pointer bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-extrabold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg">
                    <Camera className="w-4 h-4" /> Open Camera
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment"
                      onChange={handleImageCapture} 
                      className="hidden" 
                    />
                  </label>

                  <label className="flex-1 sm:flex-initial justify-center cursor-pointer bg-[#222630] hover:bg-[#2c3240] text-slate-200 border border-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md">
                    <Download className="w-4 h-4 text-slate-400" /> Gallery / File
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageCapture} 
                      className="hidden" 
                    />
                  </label>

                  {formData.imagePreviewLocal && (
                    <img src={formData.imagePreviewLocal} alt="" onClick={() => setPreviewImage(formData.imagePreviewLocal)} className="w-12 h-12 rounded-lg object-cover border border-amber-500 cursor-pointer" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="relative" ref={jewelleryDropdownRef}>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Jewellery Item Name *</label>
                  <div
                    onClick={() => setJewelleryDropdownOpen(prev => !prev)}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 flex items-center justify-between cursor-pointer"
                  >
                    <span className={formData.jewelleryItem ? 'text-white font-semibold' : 'text-slate-500'}>
                      {formData.jewelleryItem || 'Select or search jewellery item...'}
                    </span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </div>

                  {jewelleryDropdownOpen && (
                    <div className="absolute z-20 top-full left-0 right-0 mt-1.5 bg-[#181b22] border border-amber-500/50 rounded-xl shadow-2xl p-2 space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-3 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search item..."
                          value={jewellerySearchText}
                          onChange={(e) => setJewellerySearchText(e.target.value)}
                          className="w-full bg-[#111318] border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                          autoFocus
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-1">
                        {filteredJewelleryOptions.length === 0 ? (
                          <div className="p-2 text-xs text-slate-500 text-center">No items found</div>
                        ) : (
                          filteredJewelleryOptions.map(item => (
                            <div
                              key={item}
                              onClick={() => {
                                setFormData({ ...formData, jewelleryItem: item });
                                setJewelleryDropdownOpen(false);
                                setJewellerySearchText('');
                              }}
                              className="px-3 py-2 text-xs text-slate-200 hover:bg-amber-500/20 hover:text-amber-300 rounded-lg cursor-pointer transition-all font-medium"
                            >
                              {item}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {formData.jewelleryItem.includes('OTHER') && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        required
                        placeholder="Please specify custom jewellery item...*"
                        className="w-full bg-[#111318] border border-amber-500/60 rounded-xl px-3 py-2 text-sm text-amber-300 font-bold focus:outline-none"
                        value={formData.otherJewelleryItem}
                        onChange={(e) => setFormData({ ...formData, otherJewelleryItem: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Tag Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TAG-8821"
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.tagNumber}
                    onChange={(e) => setFormData({ ...formData, tagNumber: e.target.value })}
                  />
                </div>
              </div>

              <div className="p-4 bg-[#111318] border border-slate-800/80 rounded-xl space-y-4">
                <h4 className="text-xs font-bold text-amber-400 uppercase">Gold, Diamond, Color Stone & Advance Specifications</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Gold Wt (g) *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. 45.2 or 40-45"
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200"
                      value={formData.goldWeight}
                      onChange={(e) => setFormData({ ...formData, goldWeight: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Diamond Wt (ct)</label>
                    <input
                      type="text"
                      placeholder="e.g. 2.15"
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200"
                      value={formData.diamondWeight}
                      onChange={(e) => setFormData({ ...formData, diamondWeight: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Color Stone</label>
                    <input
                      type="text"
                      placeholder="e.g. Emerald 2.5ct / Ruby"
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200"
                      value={formData.colorStone}
                      onChange={(e) => setFormData({ ...formData, colorStone: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Advance (₹)</label>
                    <input
                      type="number"
                      placeholder="e.g. 5000"
                      className="w-full bg-[#181b22] border border-amber-500/50 rounded-lg px-2.5 py-2 text-sm text-amber-300 font-bold"
                      value={formData.advanceAmount}
                      onChange={(e) => setFormData({ ...formData, advanceAmount: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Gold Purity *</label>
                    <select
                      required
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200 cursor-pointer"
                      value={formData.purity}
                      onChange={(e) => setFormData({ ...formData, purity: e.target.value })}
                    >
                      <option value="" disabled>Select Purity</option>
                      <option value="22kt">22kt</option>
                      <option value="18kt">18kt</option>
                      <option value="14kt">14kt</option>
                      <option value="9kt">9kt</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Gold Rate 24KT (₹) *</label>
                    <input
                      required
                      type="number"
                      placeholder="e.g. 78500"
                      className="w-full bg-[#181b22] border border-amber-500/40 rounded-lg px-2.5 py-2 text-sm text-amber-300 font-semibold"
                      value={formData.goldRate}
                      onChange={(e) => setFormData({ ...formData, goldRate: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Color Tone</label>
                    <input
                      type="text"
                      placeholder="e.g. Yellow Gold"
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200"
                      value={formData.colorTone}
                      onChange={(e) => setFormData({ ...formData, colorTone: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Size</label>
                    <input
                      type="text"
                      placeholder="e.g. 16 inch"
                      className="w-full bg-[#181b22] border border-slate-800 rounded-lg px-2.5 py-2 text-sm text-slate-200"
                      value={formData.size}
                      onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Order Description *</label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Enter order details..."
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200"
                    value={formData.orderDescription}
                    onChange={(e) => setFormData({ ...formData, orderDescription: e.target.value })}
                  ></textarea>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Special Remarks</label>
                  <textarea
                    rows="3"
                    placeholder="Enter special remarks..."
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200"
                    value={formData.specialRemarks}
                    onChange={(e) => setFormData({ ...formData, specialRemarks: e.target.value })}
                  ></textarea>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Order Taken Date</label>
                  <input
                    type="date"
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.orderTakenDate}
                    onChange={(e) => setFormData({ ...formData, orderTakenDate: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Promised Delivery Date *</label>
                  <input
                    type="date"
                    required
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200"
                    value={formData.deliveryDate}
                    onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black px-6 py-3 rounded-xl transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  {submitting ? 'Saving to Drive & Sheets...' : 'Save Order to Google Sheets'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'karigar' && (() => {
          const amardeepOrders = activeKarigarOrders.filter(o => (o.orderPerson || '').toLowerCase() === 'amardeep');
          const gautamOrders = activeKarigarOrders.filter(o => (o.orderPerson || '').toLowerCase() === 'gautam');
          const targetKarigarList = karigarSubTab === 'Amardeep' ? amardeepOrders : gautamOrders;

          const todayDateStr = new Date().toISOString().split('T')[0];

          const getDODCategory = (dodStr) => {
            const cleanDOD = extractDateOnly(dodStr);
            if (!cleanDOD || cleanDOD === 'N/A') return 'UPCOMING';
            if (cleanDOD < todayDateStr) return 'OVERDUE';
            if (cleanDOD === todayDateStr) return 'TODAY';
            return 'UPCOMING';
          };

          let overdueCount = 0;
          let todayCount = 0;
          let upcomingCount = 0;

          targetKarigarList.forEach(o => {
            const cat = getDODCategory(o.karigarDod);
            if (cat === 'OVERDUE') overdueCount++;
            if (cat === 'TODAY') todayCount++;
            if (cat === 'UPCOMING') upcomingCount++;
          });

          const timelineFilteredList = targetKarigarList.filter(order => {
            if (karigarTimelineTab === 'ALL') return true;
            return getDODCategory(order.karigarDod) === karigarTimelineTab;
          });

          const karigarCounts = {};
          timelineFilteredList.forEach(o => {
            const kName = (o.karigarName || '').trim() || 'Unassigned';
            karigarCounts[kName] = (karigarCounts[kName] || 0) + 1;
          });

          const karigarFilteredOrders = timelineFilteredList.filter(order => {
            const kName = (order.karigarName || '').trim() || 'Unassigned';
            if (selectedKarigarTagFilter !== 'ALL' && kName.toLowerCase() !== selectedKarigarTagFilter.toLowerCase()) {
              return false;
            }

            const query = karigarSearchQuery.toLowerCase();
            return (
              String(order.orderSheetNo || '').toLowerCase().includes(query) ||
              String(order.tagNumber || '').toLowerCase().includes(query) ||
              String(order.jewelleryItem || '').toLowerCase().includes(query) ||
              String(order.customerName || '').toLowerCase().includes(query) ||
              kName.toLowerCase().includes(query)
            );
          });

          const currentExecReminders = reminders.filter(r => r.executive.toLowerCase() === karigarSubTab.toLowerCase());

          return (
            <div className="bg-[#181b22] border border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-5 sm:space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4 border-b border-slate-800 pb-4">
                <h3 className="text-base sm:text-lg font-black text-amber-400 flex items-center gap-2">
                  <Send className="w-5 h-5" /> Active Karigar Work Orders
                </h3>
                
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      placeholder="Search Order No, Tag, Item..."
                      value={karigarSearchQuery}
                      onChange={(e) => setKarigarSearchQuery(e.target.value)}
                      className="w-full bg-[#111318] border border-slate-700/80 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:flex bg-[#111317] p-1.5 rounded-2xl border border-slate-800 gap-1">
                    <button
                      onClick={() => { setKarigarSubTab('Amardeep'); setSelectedKarigarTagFilter('ALL'); }}
                      className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        karigarSubTab === 'Amardeep'
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-extrabold shadow-md'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Amardeep ({amardeepOrders.length})
                    </button>
                    <button
                      onClick={() => { setKarigarSubTab('Gautam'); setSelectedKarigarTagFilter('ALL'); }}
                      className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        karigarSubTab === 'Gautam'
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-extrabold shadow-md'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Gautam ({gautamOrders.length})
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 bg-[#111318] p-2 rounded-2xl border border-slate-800/80">
                <button
                  onClick={() => { setKarigarTimelineTab('ALL'); setSelectedKarigarTagFilter('ALL'); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    karigarTimelineTab === 'ALL'
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All Orders ({targetKarigarList.length})
                </button>

                <button
                  onClick={() => { setKarigarTimelineTab('OVERDUE'); setSelectedKarigarTagFilter('ALL'); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    karigarTimelineTab === 'OVERDUE'
                      ? 'bg-red-500 text-white font-black'
                      : 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20'
                  }`}
                >
                  🔴 Overdue ({overdueCount})
                </button>

                <button
                  onClick={() => { setKarigarTimelineTab('TODAY'); setSelectedKarigarTagFilter('ALL'); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    karigarTimelineTab === 'TODAY'
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20'
                  }`}
                >
                  🟡 Today ({todayCount})
                </button>

                <button
                  onClick={() => { setKarigarTimelineTab('UPCOMING'); setSelectedKarigarTagFilter('ALL'); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    karigarTimelineTab === 'UPCOMING'
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20'
                  }`}
                >
                  🟢 Upcoming ({upcomingCount})
                </button>

                <button
                  onClick={() => {
                    setReminderTargetExec(karigarSubTab);
                    setShowAddReminderModal(true);
                  }}
                  className="w-full sm:w-auto sm:ml-auto justify-center px-3.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Bell className="w-3.5 h-3.5 text-indigo-400" /> + Set Reminder for {karigarSubTab}
                </button>
              </div>

              {currentExecReminders.length > 0 && (
                <div className="bg-[#111318] border border-indigo-500/30 rounded-2xl p-4 space-y-2.5 shadow-xl">
                  <h4 className="text-xs font-black text-indigo-400 uppercase flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5" /> Scheduled Reminders for {karigarSubTab} ({currentExecReminders.length})
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {currentExecReminders.map(rem => {
                      const cleanRemDate = extractDateOnly(rem.date);
                      const isOverdueRem = cleanRemDate < todayDateStr;
                      const isTodayRem = cleanRemDate === todayDateStr;

                      return (
                        <div key={rem.id} className={`p-3 rounded-xl border text-xs flex justify-between items-start gap-2 ${
                          isOverdueRem
                            ? 'bg-red-500/10 border-red-500/40 text-red-200'
                            : isTodayRem
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                            : 'bg-[#181b22] border-slate-700 text-slate-200'
                        }`}>
                          <div className="space-y-1">
                            <p className="font-bold">{rem.title}</p>
                            <p className="text-[11px] font-mono opacity-80">
                              Date: {formatDDMM(cleanRemDate)} {isOverdueRem ? '⚠️ OVERDUE' : isTodayRem ? '⭐ TODAY' : ''}
                            </p>
                            {rem.setBy && (
                              <p className="text-[10px] text-indigo-300 font-semibold">
                                Set by: {rem.setBy}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={async () => {
                              setReminders(prev => prev.filter(r => r.id !== rem.id));
                              try {
                                const payload = new URLSearchParams();
                                payload.append('action', 'deleteReminder');
                                payload.append('id', rem.id);
                                await fetch(GOOGLE_SHEETS_API_URL, { method: "POST", body: payload });
                              } catch (err) {
                                console.error("Failed to delete reminder:", err);
                              }
                            }}
                            title="Delete Reminder"
                            className="p-1 text-slate-400 hover:text-red-400 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {Object.keys(karigarCounts).length > 0 && (
                <div className="bg-[#111318] border border-slate-800/80 rounded-2xl p-3 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Filter by Karigar (Tap tag to view orders)
                    </span>
                    {selectedKarigarTagFilter !== 'ALL' && (
                      <button
                        onClick={() => setSelectedKarigarTagFilter('ALL')}
                        className="text-[11px] text-amber-400 hover:underline font-bold cursor-pointer"
                      >
                        Clear Filter ✕
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setSelectedKarigarTagFilter('ALL')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        selectedKarigarTagFilter === 'ALL'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-black'
                          : 'bg-[#181b22] text-slate-300 border-slate-700/80 hover:border-amber-500/50'
                      }`}
                    >
                      All Karigars ({timelineFilteredList.length})
                    </button>

                    {Object.entries(karigarCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([kName, count], idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedKarigarTagFilter(selectedKarigarTagFilter === kName ? 'ALL' : kName)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                            selectedKarigarTagFilter === kName
                              ? 'bg-amber-500 text-slate-950 border-amber-500 font-black shadow-md'
                              : 'bg-[#181b22] text-slate-300 border-slate-700/80 hover:border-amber-500/50'
                          }`}
                        >
                          {kName} <span className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] ${
                            selectedKarigarTagFilter === kName ? 'bg-slate-950 text-amber-400' : 'bg-amber-500/15 text-amber-400'
                          }`}>{count}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {karigarFilteredOrders.length === 0 ? (
                  <p className="text-slate-500 text-sm col-span-3 text-center py-8">
                    No active work orders found for {karigarSubTab} in this category.
                  </p>
                ) : (
                  karigarFilteredOrders.map((order, idx) => {
                    const dodCat = getDODCategory(order.karigarDod);

                    return (
                      <div key={idx} className={`bg-[#111318] border rounded-2xl p-4 space-y-3 shadow-xl ${
                        dodCat === 'OVERDUE'
                          ? 'border-red-500/50'
                          : dodCat === 'TODAY'
                          ? 'border-amber-500/50'
                          : 'border-slate-800/90'
                      }`}>
                        <div className="flex items-start gap-3">
                          <DriveImage
                            order={order}
                            size="w200"
                            onClick={() => setPreviewImage(formatDriveUrl(order, 'w1600'))}
                            className="w-16 h-16 rounded-xl object-cover bg-slate-900 border border-slate-700 shrink-0 cursor-pointer hover:scale-105 transition-transform"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <h4 className="text-sm font-black text-amber-400">{order.orderSheetNo}</h4>
                                <p className="text-[11px] text-slate-400 font-mono">Tag: {order.tagNumber || 'N/A'}</p>
                                <p className="text-xs font-bold text-slate-200 mt-0.5 truncate">{order.jewelleryItem}</p>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className="px-2 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded-lg text-[10px] font-bold">
                                  {order.karigarName || 'Not Assigned'}
                                </span>
                                {dodCat === 'OVERDUE' && (
                                  <span className="px-2 py-0.5 bg-red-500/20 text-red-400 border border-red-500/40 rounded text-[9px] font-black">
                                    OVERDUE
                                  </span>
                                )}
                                {dodCat === 'TODAY' && (
                                  <span className="px-2 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/40 rounded text-[9px] font-black">
                                    TODAY
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="text-xs text-slate-300 space-y-1 bg-[#181b22] p-3 rounded-xl border border-slate-800">
                          <p>Customer: <strong className="text-white">{order.customerName}</strong></p>
                          <p>Gold: <strong>{order['Gold Weight(g)'] || order.goldWeight}g</strong> | Dia: <strong>{order['Diamond Weight(ct)'] || order.diamondWeight}ct</strong></p>
                          {order.colorStone && <p>Color Stone: <strong className="text-cyan-300">{order.colorStone}</strong></p>}
                          <p>Purity: <strong>{order.purity}</strong> | Tone: <strong>{order.colorTone || 'N/A'}</strong></p>
                          <p>Karigar DOD: <strong className={dodCat === 'OVERDUE' ? 'text-red-400' : dodCat === 'TODAY' ? 'text-amber-400' : 'text-emerald-400'}>
                            {formatDDMM(order.karigarDod)}
                          </strong></p>
                          {order.orderDescription && (
                            <p className="text-slate-300 pt-1 border-t border-slate-700/50 break-words whitespace-normal">
                              <span className="text-amber-400 font-semibold">Desc: </span>
                              <span>{order.orderDescription}</span>
                            </p>
                          )}
                          {order.dailyRemarks && (
                            <p className="text-slate-300 pt-1 border-t border-slate-700/50 break-words whitespace-normal">
                              <span className="text-purple-400 font-semibold">Remarks: </span>
                              <span>{order.dailyRemarks}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex gap-2">
                          {isAuthorizedToEdit && (
                            <button
                              onClick={() => setSelectedOrderForKarigar(order)}
                              className="flex-1 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 font-bold py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                            >
                              Update Details
                            </button>
                          )}
                          <button
                            onClick={() => setWhatsappModalData(order)}
                            className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" /> WhatsApp
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}
      </main>

      {/* ADD REMINDER MODAL */}
      {showAddReminderModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <h3 className="text-sm font-bold text-indigo-400 flex items-center gap-1.5">
                <Bell className="w-4 h-4" /> Set Reminder for {reminderTargetExec}
              </h3>
              <button onClick={() => setShowAddReminderModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const newRem = {
                  id: Date.now().toString(),
                  executive: reminderTargetExec,
                  title: reminderTitleInput.trim(),
                  date: reminderDateInput,
                  setBy: reminderSetByInput
                };
                setReminders(prev => [newRem, ...prev]);
                setReminderTitleInput('');
                setReminderDateInput('');
                setShowAddReminderModal(false);

                try {
                  const payload = new URLSearchParams();
                  payload.append('action', 'addReminder');
                  payload.append('id', newRem.id);
                  payload.append('executive', newRem.executive);
                  payload.append('title', newRem.title);
                  payload.append('date', newRem.date);
                  payload.append('setBy', newRem.setBy);

                  await fetch(GOOGLE_SHEETS_API_URL, {
                    method: "POST",
                    body: payload
                  });
                } catch (err) {
                  console.error("Failed to sync reminder to Google Sheet:", err);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Set By (Your Name) *</label>
                <select
                  required
                  value={reminderSetByInput}
                  onChange={(e) => setReminderSetByInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Sohil" className="bg-[#181b22]">Sohil</option>
                  <option value="Mohit" className="bg-[#181b22]">Mohit</option>
                  <option value="Hema" className="bg-[#181b22]">Hema</option>
                  <option value="Akansha" className="bg-[#181b22]">Akansha</option>
                  <option value="Yogita" className="bg-[#181b22]">Yogita</option>
                  <option value="Ziya" className="bg-[#181b22]">Ziya</option>
                  <option value="Deepika" className="bg-[#181b22]">Deepika</option>
                  <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                  <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Reminder Note / Order Sheet *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Call Karigar for Sheet #8155..."
                  value={reminderTitleInput}
                  onChange={(e) => setReminderTitleInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Reminder Date *</label>
                <input
                  type="date"
                  required
                  value={reminderDateInput}
                  onChange={(e) => setReminderDateInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddReminderModal(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white font-bold rounded-xl text-xs cursor-pointer"
                >
                  Save Reminder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADVANCED FILTERED EXPORT CSV MODAL (ORDERS TAB) */}
      {showExportModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <h3 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                <Download className="w-4 h-4" /> Export Orders CSV
              </h3>
              <button onClick={() => setShowExportModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Filter orders by Promised DOD date range, Salesperson, Order Executive, and Product Status before exporting.
            </p>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Start Date (DOD)</label>
                  <input
                    type="date"
                    value={exportStartDate}
                    onChange={(e) => setExportStartDate(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">End Date (DOD)</label>
                  <input
                    type="date"
                    value={exportEndDate}
                    onChange={(e) => setExportEndDate(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700 rounded-xl px-2.5 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Salesperson</label>
                <select
                  value={exportSalesperson}
                  onChange={(e) => setExportSalesperson(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="ALL" className="bg-[#181b22]">All Salespersons</option>
                  {['Sohil', 'Mohit', 'Hema', 'Akansha', 'Yogita', 'Ziya', 'Deepika'].map(s => (
                    <option key={s} value={s} className="bg-[#181b22]">{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Order Executive</label>
                <select
                  value={exportExecutive}
                  onChange={(e) => setExportExecutive(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="ALL" className="bg-[#181b22]">All Order Executives</option>
                  <option value="Amardeep" className="bg-[#181b22]">Amardeep</option>
                  <option value="Gautam" className="bg-[#181b22]">Gautam</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Product Status</label>
                <select
                  value={exportStatus}
                  onChange={(e) => setExportStatus(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-amber-400 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="ALL" className="bg-[#181b22]">All Product Statuses</option>
                  <option value="Under Process" className="bg-[#181b22]">Under Process</option>
                  <option value="Ready but bill pending" className="bg-[#181b22]">Ready but bill pending</option>
                  <option value="Packed" className="bg-[#181b22]">Packed</option>
                  {isAdminUser && <option value="Delivered" className="bg-[#181b22]">Delivered</option>}
                  <option value="--Not Assign--" className="bg-[#181b22]">--Not Assign--</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  setExportStartDate('');
                  setExportEndDate('');
                  setExportSalesperson('ALL');
                  setExportExecutive('ALL');
                  setExportStatus('ALL');
                  setShowExportModal(false);
                }}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleExportFilteredCSV}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow-md flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS POPUP AFTER ADDING AN ITEM */}
      {submittedOrderSuccessModal && lastSubmittedOrderData && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-emerald-400">Item Saved Successfully!</h3>
              <p className="text-xs text-slate-300">
                <strong>{lastSubmittedOrderData.jewelleryItem}</strong> added for customer <strong className="text-amber-400">{lastSubmittedOrderData.customerName}</strong> (Sheet: <strong>{lastSubmittedOrderData.orderSheetNo}</strong>)
              </p>
            </div>

            <div className="bg-[#111318] border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300">
              Do you want to add another jewellery item for this same customer (<strong>{lastSubmittedOrderData.customerName}</strong>)?
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={handleFinishAddingItems}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer"
              >
                No, Done
              </button>
              <button
                onClick={handleAddAnotherItemSameCustomer}
                className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black py-2.5 px-4 rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" /> Yes, Add Item
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL IMAGE PREVIEW LIGHTBOX MODAL */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <div className="relative max-w-3xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-full shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="Full Size Product"
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[85vh] object-contain rounded-2xl border-2 border-amber-500/40 shadow-2xl cursor-default"
            />
          </div>
        </div>
      )}

      {/* LOGIN MODAL */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-amber-400 flex items-center gap-2">
                <Lock className="w-4 h-4" /> Staff Authorization Login
              </h3>
              <button onClick={() => setShowLoginModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-[#111317] p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => { setLoginRoleCategory('ADMIN'); setLoginNameInput('Admin'); setLoginPinInput(''); }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  loginRoleCategory === 'ADMIN'
                    ? 'bg-amber-500 text-slate-950 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => { setLoginRoleCategory('ORDER_PERSON'); setLoginNameInput('Amardeep'); setLoginPinInput(''); }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  loginRoleCategory === 'ORDER_PERSON'
                    ? 'bg-amber-500 text-slate-950 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Order Desk
              </button>
              <button
                type="button"
                onClick={() => { setLoginRoleCategory('SALESPERSON'); setLoginNameInput('Sohil'); setLoginPinInput(''); }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  loginRoleCategory === 'SALESPERSON'
                    ? 'bg-amber-500 text-slate-950 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Salesperson
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {loginRoleCategory === 'ORDER_PERSON' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Select Order Executive</label>
                  <select
                    value={loginNameInput}
                    onChange={(e) => setLoginNameInput(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold cursor-pointer"
                  >
                    <option value="Amardeep">Amardeep</option>
                    <option value="Gautam">Gautam</option>
                  </select>
                </div>
              )}

              {loginRoleCategory === 'SALESPERSON' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Select Salesperson</label>
                  <select
                    value={loginNameInput}
                    onChange={(e) => setLoginNameInput(e.target.value)}
                    className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold cursor-pointer"
                  >
                    <option value="Sohil">Sohil</option>
                    <option value="Mohit">Mohit</option>
                    <option value="Hema">Hema</option>
                    <option value="Akansha">Akansha</option>
                    <option value="Yogita">Yogita</option>
                    <option value="Deepika">Deepika</option>
                    <option value="Ziya">Ziya</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Enter {loginRoleCategory === 'ADMIN' ? 'Admin' : loginNameInput} PIN
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter PIN"
                  value={loginPinInput}
                  onChange={(e) => setLoginPinInput(e.target.value)}
                  className="w-full bg-[#111318] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white text-center font-mono tracking-widest"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black py-2.5 rounded-xl text-xs shadow-lg cursor-pointer"
              >
                Authorize & Unlock
              </button>
            </form>
          </div>
        </div>
      )}

      {/* KARIGAR PLACEMENT MODAL */}
      {selectedOrderForKarigar && isAuthorizedToEdit && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-amber-400">
                Assign Karigar ({selectedOrderForKarigar.orderSheetNo})
              </h3>
              <button onClick={() => setSelectedOrderForKarigar(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleKarigarSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Karigar Name *</label>
                <input
                  name="karigarName"
                  type="text"
                  required
                  defaultValue={selectedOrderForKarigar.karigarName}
                  placeholder="e.g. Rajesh Karigar"
                  className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Karigar DOD *</label>
                <input
                  name="karigarDod"
                  type="date"
                  required
                  defaultValue={extractDateOnly(selectedOrderForKarigar.karigarDod) === 'N/A' ? '' : extractDateOnly(selectedOrderForKarigar.karigarDod)}
                  className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Gold Weight (g)</label>
                  <input
                    name="goldWeight"
                    type="text"
                    defaultValue={selectedOrderForKarigar['Gold Weight(g)'] || selectedOrderForKarigar.goldWeight || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Diamond Weight (ct)</label>
                  <input
                    name="diamondWeight"
                    type="text"
                    defaultValue={selectedOrderForKarigar['Diamond Weight(ct)'] || selectedOrderForKarigar.diamondWeight || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Color Stone</label>
                  <input
                    name="colorStone"
                    type="text"
                    defaultValue={selectedOrderForKarigar.colorStone || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Color Tone</label>
                  <input
                    name="colorTone"
                    type="text"
                    defaultValue={selectedOrderForKarigar.colorTone || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Purity</label>
                  <input
                    name="purity"
                    type="text"
                    defaultValue={selectedOrderForKarigar.purity || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Size</label>
                  <input
                    name="size"
                    type="text"
                    defaultValue={selectedOrderForKarigar.size || ''}
                    className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Order Description</label>
                <textarea
                  name="orderDescription"
                  rows="2"
                  defaultValue={selectedOrderForKarigar.orderDescription || ''}
                  className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                ></textarea>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Alteration Details</label>
                <textarea
                  name="alterationDetails"
                  rows="2"
                  defaultValue={selectedOrderForKarigar.alterationDetails || ''}
                  placeholder="Enter any alterations..."
                  className="w-full bg-[#111318] border border-slate-800 rounded-xl px-3 py-2 text-white"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedOrderForKarigar(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black rounded-xl shadow-lg cursor-pointer"
                >
                  Save & Generate Slip
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WHATSAPP SHARE MODAL */}
      {whatsappModalData && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-emerald-400 flex items-center gap-2">
                <Send className="w-4 h-4" /> Karigar WhatsApp Slip
              </h3>
              <button onClick={() => setWhatsappModalData(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 bg-[#111318] p-3 rounded-xl border border-slate-800">
              <DriveImage
                order={whatsappModalData}
                size="w200"
                onClick={() => setPreviewImage(formatDriveUrl(whatsappModalData, 'w1600'))}
                className="w-16 h-16 rounded-xl object-cover bg-slate-900 border border-slate-700 shrink-0 cursor-pointer"
              />
              <div className="text-xs space-y-0.5">
                <p className="font-black text-amber-400">{whatsappModalData.orderSheetNo}</p>
                <p className="font-bold text-slate-200">{whatsappModalData.jewelleryItem}</p>
                <p className="text-slate-400">Karigar: <strong className="text-emerald-400">{whatsappModalData.karigarName}</strong></p>
              </div>
            </div>

            <pre className="bg-[#111318] border border-slate-800 rounded-xl p-3.5 text-xs text-slate-200 whitespace-pre-wrap font-sans max-h-60 overflow-y-auto">
              {buildWhatsAppMessage(whatsappModalData)}
            </pre>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(buildWhatsAppMessage(whatsappModalData));
                  alert("✅ Karigar slip copied to clipboard!");
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Text
              </button>

              <button
                disabled={sharingSlip}
                onClick={() => handleShareKarigarSlip(whatsappModalData)}
                className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-black py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> {sharingSlip ? 'Preparing...' : 'Share Slip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER CRM HISTORY MODAL */}
      {selectedCustomerCRM && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#181b22] border border-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-amber-400">{selectedCustomerCRM.customerName}</h3>
                <p className="text-xs text-slate-400 font-mono">{selectedCustomerCRM.contactNumber}</p>
              </div>
              <button onClick={() => setSelectedCustomerCRM(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {selectedCustomerCRM.ordersList.map((ord, i) => (
                <div key={i} className="bg-[#111318] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <DriveImage
                      order={ord}
                      size="w200"
                      onClick={() => setPreviewImage(formatDriveUrl(ord, 'w1600'))}
                      className="w-12 h-12 rounded-lg object-cover bg-slate-900 border border-slate-700 shrink-0 cursor-pointer"
                    />
                    <div>
                      <p className="font-black text-amber-400">{ord.orderSheetNo} ({ord.tagNumber})</p>
                      <p className="font-bold text-slate-200">{ord.jewelleryItem} {ord.purity && `(${ord.purity})`}</p>
                      <p className="text-[11px] text-slate-400">DOD: {formatDDMM(ord.deliveryDate)} | Adv: ₹{ord.advanceAmount || 0}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                    {ord.productStatus || '--Not Assign--'}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-slate-800">
              <button
                onClick={() => generateCustomerPDFSlip(selectedCustomerCRM)}
                className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Order Slip PDF
              </button>

              <button
                onClick={() => {
                  const msg = buildConsolidatedCustomerMessage(selectedCustomerCRM, selectedCustomerCRM.ordersList);
                  const phone = normPhone(selectedCustomerCRM.contactNumber);
                  const url = phone ? `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                  window.open(url, '_blank');
                }}
                className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Send className="w-4 h-4" /> Send Summary on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}