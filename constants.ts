
import { Student, House } from './types';

// Strict mapping provided by the user
export const HOUSE_DORM_MAPPING: Record<House, string[]> = {
  'Temenggong': ['3A1', '3A2', '3A3', 'BK3B2', '3B2', '3B3', '3B4', '3B5', '1C2'],
  'Syahbandar': ['2B1', '2B2', '2B3', '2B4', '2B5', 'C1', 'C2', '1C3'],
  'Laksamana': ['2A4', '3A4', '1B1', 'BK1B2', '1B2', '1B3', '1B4', '1B5', 'C3', '1C1'],
  'Bendahara': ['1A1', '1A2', '1A3', '1A4', '2A1', '2A2', '2A3', '1C4']
};

// Flattened list for general use (e.g., dropdowns)
export const ALL_DORM_LABELS = Object.values(HOUSE_DORM_MAPPING).flat();

export const VALID_FORMS: number[] = [1, 2, 3, 4, 5];
export const VALID_CLASSES = ['Amanah', 'Bestari', 'Cita', 'Dinamik'];
export const NAME_SEPARATORS = ['BIN', 'ANAK', 'A/L', ''];

const generateStudents = (): Student[] => {
  const houses: House[] = ['Bendahara', 'Laksamana', 'Temenggong', 'Syahbandar'];
  const firstNames = ['AHMAD', 'MUHAMMAD', 'RAJA', 'SYED', 'WAN', 'NIK', 'ABDUL', 'AMIR', 'IRFAN', 'ZUL', 'KHAIRUL', 'HAFIZ', 'ADAM', 'IDLAN', 'FARIS'];
  const lastNames = ['HAZIQ', 'ARYAN', 'RAYYAN', 'DANISH', 'ZIQRI', 'HAFIZ', 'HAKIM', 'FAKHRUL', 'IZZAT', 'LUQMAN', 'EUSOFF', 'AIDIL', 'ZARIFF', 'TAUFIQ', 'AZMAN'];
  
  const students: Student[] = [];
  let idCounter = 1;

  for (const form of VALID_FORMS) {
    for (const className of VALID_CLASSES) {
      for (let s = 1; s <= 15; s++) { // 15 students per class for manageable mock data
        const house = houses[idCounter % 4];
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const separator = NAME_SEPARATORS[idCounter % NAME_SEPARATORS.length];
        
        const fullName = separator ? `${firstName} ${separator} ${lastName}` : `${firstName} ${lastName}`;

        // Get a room valid for this student's house
        const houseRooms = HOUSE_DORM_MAPPING[house];
        const room = houseRooms[idCounter % houseRooms.length];

        students.push({
          id: idCounter.toString(),
          name: fullName.toUpperCase(),
          code: (1000 + idCounter).toString().padStart(4, '0'),
          room: room,
          house: house,
          form: form,
          classLabel: className,
          imageUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${idCounter}`
        });
        idCounter++;
      }
    }
  }
  return students;
};

export const MOCK_STUDENTS: Student[] = generateStudents();

export const DORM_RULES = "Waktu pulang adalah jam 10:00 malam. Setiap kelewatan akan menyebabkan pemotongan demerit bagi Rumah Sukan.";
