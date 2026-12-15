import { Link } from "react-router-dom";
import {
  Briefcase,
  DollarSign,
  FileCode,
  FileSpreadsheet,
  FileText,
  Gavel,
  Layers,
  Scale,
  ShoppingCart,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

export interface OverviewKpiCounts {
  materialRequests?: number | null;
  businessCases?: number | null;
  ecrs?: number | null;
  activeRfqs?: number | null;
  openRfi?: number | null;
  openRfp?: number | null;
  reverseBids?: number | null;
  suppliers?: number | string | null;
  supplierOnboarding?: number | null;
  purchaseOrders?: number | null;
  totalSpend?: string | null;
  pendingApprovals?: number | null;
}

export interface OverviewKpiLoadingState {
  materialRequests?: boolean;
  businessCases?: boolean;
  ecrs?: boolean;
  activeRfqs?: boolean;
  openRfi?: boolean;
  openRfp?: boolean;
  reverseBids?: boolean;
  suppliers?: boolean;
  supplierOnboarding?: boolean;
  purchaseOrders?: boolean;
  totalSpend?: boolean;
  pendingApprovals?: boolean;
}

interface Props {
  counts?: OverviewKpiCounts;
  loading?: boolean;
  cardLoading?: OverviewKpiLoadingState;
}

export default function ProcurementOverviewKpis({
  counts = {},
  loading = false,
  cardLoading = {},
}: Props) {
  const cards = [
    {
      id: "mr-kpi",
      title: "Material Requests",
      value: counts.materialRequests,
      isLoading: cardLoading.materialRequests ?? (counts.materialRequests == null && loading),
      subtext: "Plant & warehouse demand",
      icon: FileSpreadsheet,
      iconBg: "bg-[#EEF4FF] text-[#1554D1]",
      route: "/material-requests",
      showTrend: false,
    },
    {
      id: "bc-kpi",
      title: "Business Cases",
      value: counts.businessCases,
      isLoading: cardLoading.businessCases ?? (counts.businessCases == null && loading),
      subtext: "Intake & procurement approvals",
      icon: FileText,
      iconBg: "bg-[#EFF6FF] text-[#2563EB]",
      route: "/intake/business-cases",
      showTrend: false,
    },
    {
      id: "ecr-kpi",
      title: "ECR / Engineering",
      value: counts.ecrs,
      isLoading: cardLoading.ecrs ?? (counts.ecrs == null && loading),
      subtext: "Engineering change requests",
      icon: FileCode,
      iconBg: "bg-[#F5F3FF] text-[#7C3AED]",
      route: "/ecr",
      showTrend: false,
    },
    {
      id: "rfq-kpi",
      title: "Active RFQs",
      value: counts.activeRfqs,
      isLoading: cardLoading.activeRfqs ?? (counts.activeRfqs == null && loading),
      subtext: "Published & under evaluation",
      icon: Layers,
      iconBg: "bg-[#EFF6FF] text-[#2563EB]",
      route: "/sourcing/rfq",
      showTrend: false,
    },
    {
      id: "rfi-kpi",
      title: "Open RFI",
      value: counts.openRfi,
      isLoading: cardLoading.openRfi ?? (counts.openRfi == null && loading),
      subtext: "Information requests active",
      icon: Briefcase,
      iconBg: "bg-[#FDF2F8] text-[#DB2777]",
      route: "/sourcing/rfi",
      showTrend: false,
    },
    {
      id: "rfp-kpi",
      title: "Open RFP",
      value: counts.openRfp,
      isLoading: cardLoading.openRfp ?? (counts.openRfp == null && loading),
      subtext: "Proposal solicitations active",
      icon: Scale,
      iconBg: "bg-[#FFF1F2] text-[#E11D48]",
      route: "/sourcing/rfp",
      showTrend: false,
    },
    {
      id: "reverse-bidding-kpi",
      title: "Reverse Bidding",
      value: counts.reverseBids,
      isLoading: cardLoading.reverseBids ?? (counts.reverseBids == null && loading),
      subtext: "Live & scheduled auctions",
      icon: Gavel,
      iconBg: "bg-[#FFFBEB] text-[#D97706]",
      route: "/sourcing/reverse-bidding",
      showTrend: false,
    },
    {
      id: "suppliers-kpi",
      title: "Active Suppliers",
      value: counts.suppliers,
      isLoading: cardLoading.suppliers ?? (counts.suppliers == null && loading),
      subtext: "Approved master vendors",
      icon: Users,
      iconBg: "bg-[#ECFDF5] text-[#059669]",
      route: "/suppliers",
      showTrend: false,
    },
    {
      id: "onboarding-kpi",
      title: "Supplier Onboarding",
      value: counts.supplierOnboarding,
      isLoading: cardLoading.supplierOnboarding ?? (counts.supplierOnboarding == null && loading),
      subtext: "Pending intake verification",
      icon: UserPlus,
      iconBg: "bg-[#F0FDFA] text-[#0D9488]",
      route: "/suppliers/onboarding",
      showTrend: false,
    },
    {
      id: "po-kpi",
      title: "Purchase Orders",
      value: counts.purchaseOrders,
      isLoading: cardLoading.purchaseOrders ?? (counts.purchaseOrders == null && loading),
      subtext: "Approved procurement orders",
      icon: ShoppingCart,
      iconBg: "bg-[#F8FAFC] text-[#475569]",
      route: "/p2p/purchase-orders",
      showTrend: false,
    },
    {
      id: "spend-kpi",
      title: "Total Spend (YTD)",
      value: counts.totalSpend,
      isLoading: cardLoading.totalSpend ?? (counts.totalSpend == null && loading),
      subtext: "Committed spend to date",
      icon: DollarSign,
      iconBg: "bg-[#F0FDF4] text-[#16A34A]",
      route: "/p2p/total-spend",
      showTrend: false,
    },
    {
      id: "approvals-kpi",
      title: "Pending Approvals",
      value: counts.pendingApprovals,
      isLoading: cardLoading.pendingApprovals ?? (counts.pendingApprovals == null && loading),
      subtext: "Action required by manager",
      icon: UserCheck,
      iconBg: "bg-[#FEF2F2] text-[#DC2626]",
      route: "/intake/business-cases",
      showTrend: false,
    },
  ];

  return (
    <section aria-labelledby="procurement-overview-heading" className="w-full">
      <div className="mb-2.5 flex items-center justify-between">
        <h2
          id="procurement-overview-heading"
          className="text-[15px] font-bold uppercase tracking-tight text-[#12213F]"
        >
          Procurement Overview
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {cards.map((card) => {
          const Icon = card.icon;
          const isCardBusy = card.isLoading && card.value == null;
          return (
            <Link
              key={card.id}
              to={card.route}
              className="group flex flex-col justify-between rounded-[10px] border border-[#E2E8F0] bg-white p-3.5 shadow-sm transition-all hover:border-[#1554D1]/40 hover:shadow-md no-underline"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-bold text-[#64748B] uppercase tracking-wider line-clamp-1">
                  {card.title}
                </span>
                <div className={`flex h-7 w-7 items-center justify-center rounded-md ${card.iconBg}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>

              <div className="mt-2">
                <div className="flex h-7 items-center">
                  {card.value != null ? (
                    <span className="text-[20px] font-extrabold tracking-tight text-[#12213F]">
                      {card.value}
                    </span>
                  ) : isCardBusy ? (
                    <div className="h-6 w-14 animate-pulse rounded bg-slate-200" />
                  ) : (
                    <span className="text-[20px] font-extrabold tracking-tight text-[#12213F]">
                      0
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[#94A3B8] line-clamp-1">
                  {card.subtext}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
