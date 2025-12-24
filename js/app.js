// app.js

// Import all logic functions from main.js
// (Assuming main.js is loaded before this file in HTML)

let currentPuzzle = null;

// Simulate Flask endpoint: GET /puzzle
async function getPuzzle() {
  currentPuzzle = await createPuzzle();
  return currentPuzzle;
}

// Simulate Flask endpoint: POST /check
async function checkSolution(guessedMapping) {
  if (!currentPuzzle) {
    return { error: "No active puzzle" };
  }

  if (!guessedMapping) {
    return { error: "Mapping required" };
  }

  const guessedHash = await hashMapping(guessedMapping);

  if (guessedHash === currentPuzzle.mappingHash) {
    return { result: "correct" };
  } else {
    return { result: "incorrect" };
  }
}

// Simulate Flask endpoint: POST /check_letter
function checkLetter(token, letter) {
  if (!currentPuzzle) {
    return { error: "No active puzzle" };
  }

  const mapping = currentPuzzle.mapping || {};
  const reverse = {};
  for (const [k, v] of Object.entries(mapping)) {
    reverse[String(v)] = k;
  }

  token = String(token).trim();
  letter = (letter || "").toUpperCase().trim();

  if (!token || !letter) {
    return { error: "number and letter required" };
  }

  if (!(token in reverse)) {
    return { error: "invalid token" };
  }

  const correctLetter = reverse[token];
  const isCorrect = correctLetter === letter;
  return { correct: isCorrect };
}

// Simulate Flask endpoint: GET /ping
function ping() {
  return { status: "ok" };
}

// Example usage — you can remove or modify this
/* (async () => {
  const puzzle = await getPuzzle();
  console.log("Puzzle created:", puzzle);

  const result = await checkLetter("5", "A");
  console.log("Check letter:", result);

  const fakeMapping = puzzle.mapping;
  const check = await checkSolution(fakeMapping);
  console.log("Check full solution:", check);
})(); */

// Utility: Load quotes from a CSV file
async function loadQuotesFromCSV(filename = "data.csv") {
  const response = await fetch(filename);
  const text = await response.text();
  const rows = text.trim().split("\n");
  const headers = rows[0].split(",");

  const quotes = rows.slice(1).map(row => {
    const values = row.split(",");
    const obj = {};
    headers.forEach((h, i) => (obj[h.trim()] = values[i]?.trim() || ""));
    return obj;
  });

  return quotes;
}

// Utility: Get a random quote
async function getRandomQuote() {
  const quotes = await loadQuotesFromCSV();
  const randomIndex = Math.floor(Math.random() * quotes.length);
  return quotes[randomIndex];
}

// Generate random mapping (A-Z → 1-26)
function generateMapping() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const numbers = Array.from({ length: 26 }, (_, i) => i + 1);
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  const mapping = {};
  letters.forEach((letter, i) => (mapping[letter] = numbers[i]));
  return mapping;
}

// Encrypt quote using mapping
function encryptQuote(quote, mapping) {
  const upper = quote.toUpperCase();
  const encrypted = [];

  for (const char of upper) {
    if (mapping[char]) {
      encrypted.push(mapping[char].toString());
    } else if (char === " ") {
      encrypted.push(" ");
    } else {
      encrypted.push(char);
    }
  }

  return encrypted.join(" ");
}

// Hash mapping (SHA-256)
async function hashMapping(mapping) {
  const mappingStr = Object.keys(mapping)
    .sort()
    .map(k => `${k}:${mapping[k]}`)
    .join("");

  const encoder = new TextEncoder();
  const data = encoder.encode(mappingStr);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}

// Get total and letter counts
function getLettersCount(quote) {
  const letters = quote.toUpperCase().split("").filter(c => /[A-Z]/.test(c));
  const total = letters.length;
  const counts = {};
  for (const c of letters) {
    counts[c] = (counts[c] || 0) + 1;
  }
  return { total, counts };
}

// Pick revealed letters by percentage
function pickRevealedLettersByPercentage(quote, mapping, percentage = 0.2) {
  const lettersOnly = quote.toUpperCase().split("").filter(c => /[A-Z]/.test(c));
  const totalLetters = lettersOnly.length;
  const revealCount = Math.max(1, Math.floor(totalLetters * percentage));

  const positions = {};
  quote.toUpperCase().split("").forEach((char, idx) => {
    if (/[A-Z]/.test(char)) {
      if (!positions[char]) positions[char] = [];
      positions[char].push(idx);
    }
  });

  const revealed = {};
  const revealedLetters = new Set();
  let attempts = 0;

  while (Object.keys(revealed).length < revealCount && attempts < totalLetters * 3) {
    attempts++;
    const char = lettersOnly[Math.floor(Math.random() * lettersOnly.length)];

    if (revealedLetters.has(char)) continue;

    if (positions[char].length > 1) {
      revealed[char] = mapping[char];
      revealedLetters.add(char);
    } else {
      revealed[char] = mapping[char];
      revealedLetters.add(char);
    }
  }

  return revealed;
}

// Main: Create puzzle
async function createPuzzle() {
  const quoteData = await getRandomQuote();
  const quote = quoteData["Quote"];

  const mapping = generateMapping();
  const encrypted = encryptQuote(quote, mapping);
  const mappingHash = await hashMapping(mapping);
  const revealed = pickRevealedLettersByPercentage(quote, mapping, 0.1);
  const { total, counts } = getLettersCount(quote);

  return {
    encrypted,
    mappingHash, // hidden solution
    mapping,
    letter_counts: counts,
    total,
    quote,
    revealed,
    author: quoteData["Spoken by"] || "",
    who: quoteData["Who"] || "",
    book: quoteData["Book"] || "",
    year: quoteData["Year"] || ""
  };
}

/* createPuzzle().then(puzzle => console.log(puzzle)); */