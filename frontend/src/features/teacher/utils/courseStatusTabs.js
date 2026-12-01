export const COURSE_STATUS_ORDER = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "HIDDEN",
];

export const COURSE_STATUS_META = {
  ALL: {
    key: "ALL",
    label: "Tất cả",
    accent: "#2563eb",
    softBg: "rgba(37, 99, 235, 0.1)",
    dotColor: "#2563eb",
    emptyText: "Bạn chưa tạo khoá học nào.",
  },
  DRAFT: {
    key: "DRAFT",
    label: "Bản nháp",
    badgeCls: "neutral",
    accent: "#475569",
    softBg: "#f1f5f9",
    dotColor: "#64748b",
    emptyText: "Không có khoá học nào ở trạng thái Bản nháp.",
  },
  PENDING_REVIEW: {
    key: "PENDING_REVIEW",
    label: "Chờ duyệt",
    badgeCls: "warn",
    accent: "#b45309",
    softBg: "#fef3c7",
    dotColor: "#f59e0b",
    emptyText: "Không có khoá học nào đang chờ duyệt.",
  },
  PUBLISHED: {
    key: "PUBLISHED",
    label: "Đã xuất bản",
    badgeCls: "good",
    accent: "#15803d",
    softBg: "#dcfce7",
    dotColor: "#16a34a",
    emptyText: "Chưa có khoá học nào được xuất bản.",
  },
  REJECTED: {
    key: "REJECTED",
    label: "Bị từ chối",
    badgeCls: "bad",
    accent: "#dc2626",
    softBg: "#fee2e2",
    dotColor: "#ef4444",
    emptyText: "Không có khoá học nào bị từ chối.",
  },
  HIDDEN: {
    key: "HIDDEN",
    label: "Đã ẩn",
    badgeCls: "neutral",
    accent: "#475569",
    softBg: "#f1f5f9",
    dotColor: "#94a3b8",
    emptyText: "Không có khoá học nào đang bị ẩn.",
  },
};

export function normalizeCourseStatus(rawStatus) {
  const upper = (rawStatus || "DRAFT").toUpperCase();
  if (COURSE_STATUS_ORDER.includes(upper)) return upper;
  if (upper === "SUSPENDED") return "HIDDEN";
  return "DRAFT";
}

export function getCourseStatusTabs(courses = []) {
  const list = Array.isArray(courses) ? courses : [];
  const counts = {
    ALL: list.length,
    DRAFT: 0,
    PENDING_REVIEW: 0,
    PUBLISHED: 0,
    REJECTED: 0,
    HIDDEN: 0,
  };

  list.forEach((c) => {
    const key = normalizeCourseStatus(c?.status);
    counts[key] = (counts[key] || 0) + 1;
  });

  return ["ALL", ...COURSE_STATUS_ORDER].map((key) => ({
    ...COURSE_STATUS_META[key],
    count: counts[key] || 0,
  }));
}

export function groupCoursesByStatus(courses = []) {
  const list = Array.isArray(courses) ? courses : [];
  const buckets = new Map(COURSE_STATUS_ORDER.map((k) => [k, []]));

  list.forEach((c) => {
    const key = normalizeCourseStatus(c?.status);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  });

  return COURSE_STATUS_ORDER.filter(
    (key) => (buckets.get(key)?.length || 0) > 0,
  ).map((key) => ({
    ...COURSE_STATUS_META[key],
    status: key,
    courses: buckets.get(key),
  }));
}

export function filterCoursesByStatus(courses = [], statusKey = "ALL") {
  const list = Array.isArray(courses) ? courses : [];
  if (!statusKey || statusKey === "ALL") return list;
  return list.filter((c) => normalizeCourseStatus(c?.status) === statusKey);
}
