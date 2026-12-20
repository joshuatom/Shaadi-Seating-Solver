// Sample wedding for the Shaadi Seating Solver.
// Hall: stage at z = -12 (warm end), entrance at z = +12 (draughty end).
// 40 guests are confirmed. Two families are still pending and arrive through the RSVP flow:
// the Tripathis (4, one is a child) and the Menons (2, one is elderly).

export const hall = {
  width: 20,
  depth: 24,
  autoWarmth: false,
  heaters: [
    { x: -8.5, z: -9 },
    { x: 8.5, z: -9 },
  ],
};

// 6 tables of 8 seats. warmth: 1 (cold, near the door) to 5 (warmest, near heaters)
export const tables = [
  { id: "t1", name: "Table 1", x: -6, z: -3, capacity: 8, warmth: 4 },
  { id: "t2", name: "Table 2", x: 0, z: -3, capacity: 8, warmth: 5 },
  { id: "t3", name: "Table 3", x: 6, z: -3, capacity: 8, warmth: 4, diet: "veg" },
  { id: "t4", name: "Table 4", x: -6, z: 4, capacity: 8, warmth: 2 },
  { id: "t5", name: "Table 5", x: 0, z: 4, capacity: 8, warmth: 1 },
  { id: "t6", name: "Table 6", x: 6, z: 4, capacity: 8, warmth: 3 },
];

export const allGuests = [
  { id: "g1", name: "Dadaji Sharma", familyId: "f1", familyName: "Sharma", side: "groom", elderly: true, wheelchair: false, rsvp: "yes" },
  { id: "g2", name: "Dadiji Sharma", familyId: "f1", familyName: "Sharma", side: "groom", elderly: true, wheelchair: false, rsvp: "yes" },
  { id: "g3", name: "Rajesh Sharma", familyId: "f1", familyName: "Sharma", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g4", name: "Sunita Sharma", familyId: "f1", familyName: "Sharma", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g5", name: "Aarav Sharma", familyId: "f1", familyName: "Sharma", side: "groom", elderly: false, wheelchair: false, child: true, rsvp: "yes" },
  { id: "g6", name: "Nana Verma", familyId: "f2", familyName: "Verma", side: "bride", elderly: true, wheelchair: false, rsvp: "yes" },
  { id: "g7", name: "Nani Verma", familyId: "f2", familyName: "Verma", side: "bride", elderly: true, wheelchair: true, rsvp: "yes" },
  { id: "g8", name: "Mohan Verma", familyId: "f2", familyName: "Verma", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g9", name: "Rekha Verma", familyId: "f2", familyName: "Verma", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g10", name: "Priya Verma", familyId: "f2", familyName: "Verma", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g11", name: "Anil Gupta", familyId: "f3", familyName: "Gupta", side: "groom", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g12", name: "Meena Gupta", familyId: "f3", familyName: "Gupta", side: "groom", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g13", name: "Rohan Gupta", familyId: "f3", familyName: "Gupta", side: "groom", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g14", name: "Kavya Gupta", familyId: "f3", familyName: "Gupta", side: "groom", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g15", name: "Mama ji Iyer", familyId: "f4", familyName: "Iyer", side: "bride", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g16", name: "Mami ji Iyer", familyId: "f4", familyName: "Iyer", side: "bride", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g17", name: "Lakshmi Iyer", familyId: "f4", familyName: "Iyer", side: "bride", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g18", name: "Arjun Iyer", familyId: "f4", familyName: "Iyer", side: "bride", elderly: false, wheelchair: false, diet: "veg", rsvp: "yes" },
  { id: "g19", name: "Abdul Khan", familyId: "f5", familyName: "Khan", side: "bride", elderly: true, wheelchair: true, rsvp: "yes" },
  { id: "g20", name: "Farida Khan", familyId: "f5", familyName: "Khan", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g21", name: "Imran Khan", familyId: "f5", familyName: "Khan", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g22", name: "Zoya Khan", familyId: "f5", familyName: "Khan", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g23", name: "Sana Khan", familyId: "f5", familyName: "Khan", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g24", name: "Harbans Singh", familyId: "f6", familyName: "Singh", side: "groom", elderly: true, wheelchair: false, rsvp: "yes" },
  { id: "g25", name: "Gurpreet Singh", familyId: "f6", familyName: "Singh", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g26", name: "Simran Singh", familyId: "f6", familyName: "Singh", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g27", name: "Jasleen Singh", familyId: "f6", familyName: "Singh", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g28", name: "Karan Singh", familyId: "f6", familyName: "Singh", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g29", name: "Chacha ji Patel", familyId: "f7", familyName: "Patel", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g30", name: "Chachi ji Patel", familyId: "f7", familyName: "Patel", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g31", name: "Hetal Patel", familyId: "f7", familyName: "Patel", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g32", name: "Dev Patel", familyId: "f7", familyName: "Patel", side: "groom", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g33", name: "Bimal Das", familyId: "f8", familyName: "Das", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g34", name: "Shipra Das", familyId: "f8", familyName: "Das", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g35", name: "Ritu Das", familyId: "f8", familyName: "Das", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g36", name: "Sourav Das", familyId: "f8", familyName: "Das", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g37", name: "Venkat Reddy", familyId: "f9", familyName: "Reddy", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g38", name: "Padma Reddy", familyId: "f9", familyName: "Reddy", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g39", name: "Teja Reddy", familyId: "f9", familyName: "Reddy", side: "bride", elderly: false, wheelchair: false, child: true, rsvp: "yes" },
  { id: "g40", name: "Nisha Reddy", familyId: "f9", familyName: "Reddy", side: "bride", elderly: false, wheelchair: false, rsvp: "yes" },
  { id: "g41", name: "Tripathi Uncle", familyId: "f10", familyName: "Tripathi", side: "groom", elderly: false, wheelchair: false, rsvp: "pending" },
  { id: "g42", name: "Tripathi Aunty", familyId: "f10", familyName: "Tripathi", side: "groom", elderly: false, wheelchair: false, rsvp: "pending" },
  { id: "g43", name: "Ishaan Tripathi", familyId: "f10", familyName: "Tripathi", side: "groom", elderly: false, wheelchair: false, rsvp: "pending" },
  { id: "g44", name: "Anvi Tripathi", familyId: "f10", familyName: "Tripathi", side: "groom", elderly: false, wheelchair: false, child: true, rsvp: "pending" },
  { id: "g45", name: "Menon Thatha", familyId: "f11", familyName: "Menon", side: "bride", elderly: true, wheelchair: false, rsvp: "pending" },
  { id: "g46", name: "Divya Menon", familyId: "f11", familyName: "Menon", side: "bride", elderly: false, wheelchair: false, rsvp: "pending" },
];

// Hard: these pairs must sit at different tables
export const feuds = [
  ["g4", "g17"],
  ["g15", "g29"],
  ["g8", "g33"],
];

// Hard: these pairs must sit at the same table (carers for the wheelchair users)
export const together = [
  ["g7", "g10"],
  ["g19", "g21"],
];

// Soft: cousins who should sit together, and an awkward pair who should not
export const near = [["g5", "g13"]];
export const apart = [["g11", "g25"]];

export const sampleSetup = { hall, tables, guests: allGuests, feuds, together, near, apart, weights: {} };

// Convenience exports for tests: the confirmed guests and the late families.
export const guests = allGuests.filter((g) => g.rsvp === "yes");
export const lateFamily = allGuests.filter((g) => g.familyId === "f10");
export const secondLateFamily = allGuests.filter((g) => g.familyId === "f11");
