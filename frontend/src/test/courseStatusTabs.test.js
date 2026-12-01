import test from "node:test";
import assert from "node:assert/strict";
import {
  getCourseStatusTabs,
  groupCoursesByStatus,
  filterCoursesByStatus,
  normalizeCourseStatus,
} from "../features/teacher/utils/courseStatusTabs.js";

const sampleCourses = [
  { id: "c1", title: "Part 1", status: "DRAFT" },
  { id: "c2", title: "Part 5", status: "PUBLISHED" },
  { id: "c3", title: "Toeic Cap Toc", status: "DRAFT" },
  { id: "c4", title: "Grammar Basic", status: "PENDING_REVIEW" },
  { id: "c5", title: "Old Course", status: "REJECTED" },
];

test("getCourseStatusTabs starts with ALL tab followed by status tabs with accurate counts", () => {
  const tabs = getCourseStatusTabs(sampleCourses);
  assert.deepEqual(
    tabs.map((t) => [t.key, t.count]),
    [
      ["ALL", 5],
      ["DRAFT", 2],
      ["PENDING_REVIEW", 1],
      ["PUBLISHED", 1],
      ["REJECTED", 1],
      ["HIDDEN", 0],
    ],
  );
});

test("groupCoursesByStatus returns non-empty status rows in workflow order", () => {
  const groups = groupCoursesByStatus(sampleCourses);
  assert.deepEqual(
    groups.map((g) => [g.status, g.courses.map((c) => c.id)]),
    [
      ["DRAFT", ["c1", "c3"]],
      ["PENDING_REVIEW", ["c4"]],
      ["PUBLISHED", ["c2"]],
      ["REJECTED", ["c5"]],
    ],
  );
});

test("filterCoursesByStatus filters accurately and normalizes SUSPENDED to HIDDEN", () => {
  assert.equal(filterCoursesByStatus(sampleCourses, "ALL").length, 5);
  assert.deepEqual(
    filterCoursesByStatus(sampleCourses, "DRAFT").map((c) => c.id),
    ["c1", "c3"],
  );
  assert.deepEqual(filterCoursesByStatus(sampleCourses, "HIDDEN"), []);
  assert.equal(normalizeCourseStatus("SUSPENDED"), "HIDDEN");
});
