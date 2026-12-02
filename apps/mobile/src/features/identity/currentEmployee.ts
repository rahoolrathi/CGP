/**
 * TEMPORARY until sign-in is built (Increment 1): the app always runs as one hard-coded
 * test employee from the seeded roster. Replace with the signed-in user's profile.
 */
export interface CurrentEmployee {
  id: string;
  employeeId: string;
  fullName: string;
  departmentName: string;
}

const TEST_EMPLOYEE: CurrentEmployee = {
  id: '01a21dae-68f5-7925-be25-3cb1d770824b',
  employeeId: 'CGB1001',
  fullName: 'Ahmed Al-Thani',
  departmentName: 'Finance',
};

export function useCurrentEmployee(): CurrentEmployee {
  return TEST_EMPLOYEE;
}

/** Same as `useCurrentEmployee`, for code outside React (data sources, stores). */
export function getCurrentEmployee(): CurrentEmployee {
  return TEST_EMPLOYEE;
}
