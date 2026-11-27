// Icon Lucide dùng trong app (chỉ nạp các icon cần dùng để file nhẹ).
// Thêm icon mới: thêm tên PascalCase vào danh sách dưới (vd data-lucide="map-pin" → MapPin).
import { createIcons, AlertCircle, ArrowRight, ArrowUpRight, BadgeCheck, Banknote, Bell, BellRing, Building2, Check, CheckCircle2, ChevronDown, Cloud, Download, Eraser, FileCheck2, FileText, KeyRound, LogOut, MapPin, MoreVertical, Pencil, Phone, Play, Plus, Printer, Receipt, RefreshCw, RotateCcw, Search, ShieldCheck, Trash2, Truck, User, Users, X, Zap } from 'lucide';

const icons = { AlertCircle, ArrowRight, ArrowUpRight, BadgeCheck, Banknote, Bell, BellRing, Building2, Check, CheckCircle2, ChevronDown, Cloud, Download, Eraser, FileCheck2, FileText, KeyRound, LogOut, MapPin, MoreVertical, Pencil, Phone, Play, Plus, Printer, Receipt, RefreshCw, RotateCcw, Search, ShieldCheck, Trash2, Truck, User, Users, X, Zap };

export const renderIcons = () => createIcons({ icons });
