import type { ClassState } from '@digital-lab/shared'
import { useEffect, useState } from 'react'
import { watchClass, type Lesson, type Student, type StudentCall } from './live'

export type Room = ReturnType<typeof useClass>

/** Everything the staff see of the class, always up to date. */
export function useClass() {
  const [state, setState] = useState<ClassState | null>(null)
  const [lessons, setLessons] = useState<Lesson[] | null>(null)
  const [lessonsRefused, setLessonsRefused] = useState(false)
  const [students, setStudents] = useState<Student[]>([])
  const [calls, setCalls] = useState<StudentCall[]>([])
  const [online, setOnline] = useState(true)
  const [clockOffset, setClockOffset] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(
    () =>
      watchClass({
        onClass: setState,
        onLessons: setLessons,
        onLessonsRefused: () => setLessonsRefused(true),
        onStudents: setStudents,
        onCalls: setCalls,
        onOnline: setOnline,
        onClockOffset: setClockOffset,
        onProblem: () => setFailed(true),
      }),
    [],
  )

  const send = (change: Promise<unknown>) => {
    setFailed(false)
    change.catch(() => setFailed(true))
  }

  return { state, lessons, lessonsRefused, students, calls, online, clockOffset, failed, send }
}
