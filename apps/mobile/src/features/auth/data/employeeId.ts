/** CGB Employee IDs are digits only (e.g. 40002235): anything else never gets typed in. */
export function cleanEmployeeId(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 20);
}
