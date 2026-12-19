import { 
  Calendar, User, Tag, ArrowRight, PlayCircle, Share2, TrendingUp, X, 
  ExternalLink, MessageCircle, Copy, Check, ShieldAlert, 
  FileCheck, Anchor, AlertTriangle, CheckCircle2, Building2, Globe,
  Upload, Search, Plus
} from 'lucide-react';
import { autoSeoEngine, UploadedB2BArticle } from '../../services/autoSeoEngine';
import { productImageManagerService } from '../../services/productImageManagerService';
import blogImage from '../../assets/images/regenerated_image_1787916463995.jpg';
import buyerNoMoneyImage from '../../assets/images/regenerated_image_1787986452542.jpg';
import brokersImage from '../../assets/images/regenerated_image_1788177506942.jpg';
import seriousSellerImage from '../../assets/images/regenerated_image_1788943920904.webp';

const Linkedin: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const Twitter: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  </svg>
);
