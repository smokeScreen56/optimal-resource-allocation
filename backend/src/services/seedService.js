import { Student } from '../models/Student.js';
import { Professor } from '../models/Professor.js';
import { Allocation } from '../models/Allocation.js';

const DEPARTMENTS = ['Computer Science', 'Data Science', 'Artificial Intelligence', 'Cybersecurity', 'Software Systems'];

const PROF_NAMES = [
  'Dr. Aarav Sharma',
  'Dr. Meera Iyer',
  'Dr. Rohan Kulkarni',
  'Dr. Ananya Nair',
  'Dr. Vikram Deshmukh',
  'Dr. Priya Verma',
  'Dr. Siddharth Rao',
  'Dr. Kavita Menon',
  'Dr. Arjun Chatterjee',
  'Dr. Neha Kapoor'
];

const FIRST_NAMES = [
  'Aditya', 'Bhavna', 'Chirag', 'Divya', 'Eshan', 'Farah', 'Gaurav', 'Harini', 'Ishaan', 'Jhanvi',
  'Karan', 'Lavanya', 'Manav', 'Nandini', 'Omkar', 'Pallavi', 'Qasim', 'Rhea', 'Sahil', 'Tanvi',
  'Uday', 'Vaishnavi', 'Waseem', 'Xenia', 'Yash', 'Zoya', 'Abhinav', 'Bhumi', 'Chetan', 'Deepika',
  'Ekta', 'Faizan', 'Geeta', 'Harsh', 'Ira', 'Jay', 'Kriti', 'Lakshay', 'Mihir', 'Niharika',
  'Ojas', 'Pranav', 'Rashi', 'Samar', 'Trisha', 'Utkarsh', 'Vidhi', 'Varun', 'Yamini', 'Zain'
];

export async function seedSampleDataset(preset = 'small') {
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  if (preset === 'full') {
    const professors = Array.from({ length: 10 }, (_, idx) => ({
      professorId: `P${String(idx + 1).padStart(2, '0')}`,
      name: PROF_NAMES[idx],
      capacity: idx < 4 ? 6 : 5,
      department: DEPARTMENTS[idx % DEPARTMENTS.length]
    }));

    await Professor.insertMany(professors);

    const students = Array.from({ length: 50 }, (_, idx) => {
      const p1 = professors[idx % 10].professorId;
      const p2 = professors[(idx + 3) % 10].professorId;
      const p3 = professors[(idx + 6) % 10].professorId;
      const p4 = professors[(idx + 8) % 10].professorId;
      const prefs = [...new Set([p1, p2, p3, p4])];

      return {
        studentId: `S${String(idx + 1).padStart(3, '0')}`,
        name: `${FIRST_NAMES[idx]} #${idx + 1}`,
        eligibleProfessors: prefs,
        preferences: prefs
      };
    });

    await Student.insertMany(students);
    return { preset: 'full', professorsCreated: professors.length, studentsCreated: students.length };
  }

  // Default 'small' preset: 6 students, 3 professors — great for interactive graph visualization
  const professors = [
    { professorId: 'P01', name: 'Dr. Aarav Sharma', capacity: 2, department: 'Computer Science' },
    { professorId: 'P02', name: 'Dr. Meera Iyer', capacity: 2, department: 'Artificial Intelligence' },
    { professorId: 'P03', name: 'Dr. Rohan Kulkarni', capacity: 2, department: 'Data Science' }
  ];
  await Professor.insertMany(professors);

  const students = [
    { studentId: 'S001', name: 'Aditya Sen', eligibleProfessors: ['P01', 'P02'], preferences: ['P01', 'P02'] },
    { studentId: 'S002', name: 'Bhavna Nair', eligibleProfessors: ['P01', 'P03'], preferences: ['P01', 'P03'] },
    { studentId: 'S003', name: 'Chirag Patel', eligibleProfessors: ['P01', 'P02', 'P03'], preferences: ['P01', 'P02', 'P03'] },
    { studentId: 'S004', name: 'Divya Menon', eligibleProfessors: ['P02', 'P03'], preferences: ['P02', 'P03'] },
    { studentId: 'S005', name: 'Eshan Verma', eligibleProfessors: ['P02'], preferences: ['P02'] },
    { studentId: 'S006', name: 'Farah Khan', eligibleProfessors: ['P01', 'P03'], preferences: ['P03', 'P01'] }
  ];
  await Student.insertMany(students);

  return { preset: 'small', professorsCreated: professors.length, studentsCreated: students.length };
}

