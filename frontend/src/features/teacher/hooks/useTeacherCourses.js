import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as coursesApi from '@shared/api/courses.js'
import { getCourseReadiness } from '@teacher/api/teacher.js'

/** Lấy báo cáo điều kiện gửi duyệt của khoá học (chia sẻ cache với sidebar & modal) */
export function useCourseReadiness(courseId) {
  return useQuery({
    queryKey: ['course-readiness', courseId],
    queryFn: () => getCourseReadiness(courseId),
    enabled: Boolean(courseId),
    staleTime: 10000,
  })
}

/** Đồng bộ lại danh sách + chi tiết khoá học sau khi giáo viên thao tác ghi */
function useInvalidateCourses() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['courses'] })
    qc.invalidateQueries({ queryKey: ['course-readiness'] })
  }
}

export function useCreateCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: coursesApi.createCourse,
    onSuccess: invalidate,
  })
}

export function useUpdateCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: ({ id, payload }) => coursesApi.updateCourse(id, payload),
    onSuccess: invalidate,
  })
}

export function useSubmitCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: coursesApi.submitCourse,
    onSuccess: invalidate,
  })
}

export function useHideCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: coursesApi.hideCourse,
    onSuccess: invalidate,
  })
}

export function useShowCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: coursesApi.showCourse,
    onSuccess: invalidate,
  })
}

export function useCancelSubmitCourse() {
  const invalidate = useInvalidateCourses()
  return useMutation({
    mutationFn: coursesApi.cancelSubmitCourse,
    onSuccess: invalidate,
  })
}
