$(document).ready(function () {
  createKeyboard();
  loadPuzzle();
  renderLives();
  $(document).on("keydown", function(e){
    const key = e.key.toUpperCase();
    if (/^[A-Z]$/.test(key)) {
      handleKeyboardInput(key);
    }

    if (key === "ARROWRIGHT") {
      e.preventDefault();
      moveToNextCell();
    }

    if (key === "ARROWLEFT") {
      e.preventDefault();
      moveToPrevCell();
    }
  })

  $("#menu").on("click", function(e){
    $(".controls").toggleClass("hide");
  })

  $("#closeMenu").on("click", function(e){
    $(".controls").addClass("hide");
  })
});

let puzzleData = null;
let initialPuzzleData = null;
let initialRevealed = null;
const maxMistakes = 5;
let mistakes = 0;
let defaultColor = "var(--text-color)";
let correctColor = "#0f9c00";
let wrongColor = "#f08080";
let activeCell = null; // track selected puzzle cell

function createKeyboard() {
  const keyboardDiv = $("#keyboard");
  keyboardDiv.empty();

  const rows = [
    "QWERTYUIOP",
    "ASDFGHJKL",
    "ZXCVBNM"
  ];

  rows.forEach(row => {
    const rowDiv = $("<div>").addClass("keyboard-row");

    row.split("").forEach(letter => {
      const button = $("<button>")
        .addClass("key")
        .text(letter)
        .attr("id", "key-" + letter)
        .on("click", function () {
          handleKeyboardInput(letter);
        });

      rowDiv.append(button);
    });

    keyboardDiv.append(rowDiv);
  });
}

async function loadPuzzle() {
  mistakes = 0;
  const data = await getPuzzle(); // from app.js
  puzzleData = data;
  initialPuzzleData = data.encrypted;
  initialRevealed = data.revealed;
  renderLives();
  renderPuzzle(data.encrypted, data.revealed);
}

function restartGame() {
  mistakes = 0;
  renderLives();
  $("#status").empty();
  $("body").removeClass("finished");
  $(".key").removeClass("disabled");

  renderPuzzle(initialPuzzleData, initialRevealed);
}

function renderPuzzle(encrypted, revealed) {
  const $container = $("#puzzle-container");
  $container.empty();

  const counts = puzzleData.letter_counts || {};
  const revealedOnce = {};
  const tokens = encrypted.split(" ");
  let $wordWrapper = $("<div>").addClass("puzzle-word");

  const pushWord = () => {
    if ($wordWrapper.children().length) {
      $container.append($wordWrapper);
      $wordWrapper = $("<div>").addClass("puzzle-word");
    }
  };

  tokens.forEach((token, idx) => {
    if (token === "") {
      pushWord();
      return;
    }

    if (isNaN(token)) {
      $("<div>").addClass("puzzle-char static").text(token).appendTo($wordWrapper);
      return;
    }

    const $wrapper = $("<div>").addClass("puzzle-char").attr("data-number", token);
    const $numLabel = $("<div>").addClass("number").text(token);
    const $letterBox = $("<div>").addClass("letter-box").attr("data-number", token);

    $wrapper.append($letterBox, $numLabel).appendTo($wordWrapper);

    const revealedEntry = Object.entries(revealed).find(([letter, num]) => num == token);
    if (revealedEntry) {
      const [letter] = revealedEntry;
      const letterCount = counts[letter] || 0;

      if (letterCount === 1) {
        $letterBox.text(letter).addClass("revealed").data("solved", true);
        $numLabel.addClass("hide");
      } else if (!(letter in revealedOnce)) {
        if (Math.random() < 0.5 || idx === tokens.length - 1) {
          $letterBox.text(letter).addClass("revealed").data("solved", true);
          revealedOnce[letter] = true;
        }
      }
    }

    // click handler to set active cell
    $wrapper.on("click", function () {
      $(".puzzle-char.active").removeClass("active");
      $wrapper.addClass("active");
      activeCell = $wrapper;
    });
  });

  pushWord();
}

function handleKeyboardInput(letter) {
  if (!activeCell) return;

  const token = activeCell.attr("data-number");
  const $letterBox = activeCell.find(".letter-box");
  
  const button = $("#key-" + letter);
  if (button) {
    button.addClass("active");
    setTimeout(() => {
      button.removeClass("active");
    }, 800);
  } 
  
  const json = checkLetter(token, letter); // from app.js
  if (json.correct) {
    $letterBox.text(letter).css("color", correctColor).data("solved", true);
    flashAndAdvance(activeCell);
    if (checkIfPuzzleSolved()) {
      showGameFinish();
    }
  } else {
    $letterBox.text(letter).css("color", wrongColor);
    flashAndReset(activeCell);
    loseLife();
  }
}

function moveToNextCell() {
  if (!activeCell) return;

  let $next = activeCell.nextAll(".puzzle-char").find(".letter-box:not(.revealed)").filter(function () {
    return !$(this).data("solved");
  }).first();

  if (!$next.length) {
    $next = activeCell.closest(".puzzle-word")
      .nextAll(".puzzle-word")
      .find(".puzzle-char")
      .first();
    $next = getItem("next", $next);
    if (!$next.length) {
      $next = $("#puzzle-container").find(".puzzle-word")
      .find(".puzzle-char:not(.static)")
      .first();
      $next = getItem("next", $next);
    }
  }

  if ($next.length) {
    $(".puzzle-char.active").removeClass("active");
    $next.closest(".puzzle-char").addClass("active");
    activeCell = $next.closest(".puzzle-char");
  }
}


function moveToPrevCell() {
  if (!activeCell) return;

  let $prev = activeCell.prevAll(".puzzle-char").find(".letter-box:not(.revealed)").filter(function () {
    return !$(this).data("solved");
  }).last();

  if (!$prev.length) {
    $prev = activeCell.closest(".puzzle-word")
      .prev(".puzzle-word")
      .find(".puzzle-char")
      .last();
    $prev = getItem("prev", $prev);
    if (!$prev.length) {
      $prev = $("#puzzle-container").find(".puzzle-word")
      .find(".puzzle-char:not(.static)")
      .last();
      $prev = getItem("prev", $prev);
    }
  }

   if ($prev.length) {
    $(".puzzle-char.active").removeClass("active");
    $prev.closest(".puzzle-char").addClass("active");
    activeCell = $prev.closest(".puzzle-char");
  }
}

function getItem($direction, $ele){
  if ($ele && $ele.find(".letter-box") && !$ele.find(".letter-box").hasClass("revealed")) {
    return $ele;
  }

  let item = null;
  if ($direction == "prev") {
    item =  $ele.prevAll(".puzzle-char").find(".letter-box:not(.revealed)").filter(function () {
      return !$(this).data("solved");
    }).last();
  }

  if($direction == "next") {
    item =  $ele.nextAll(".puzzle-char").find(".letter-box:not(.revealed)").filter(function () {
      return !$(this).data("solved");
    }).first();
  }
  return item;
}

function flashAndAdvance($cell, ms = 800) {
  setTimeout(() => {
    $cell.find(".letter-box").css("color", defaultColor);
    hideNumber($cell.data("number"));
  }, ms);

  let $next = $cell.nextAll(".puzzle-char").find(".letter-box:not(.revealed)").filter(function () {
    return !$(this).data("solved");
  }).first();

  if (!$next.length) {
    $next = $cell.closest(".puzzle-word").nextAll(".puzzle-word")
      .find(".letter-box:not(.revealed)").filter(function () {
        return !$(this).data("solved");
      }).first();
  }

  if ($next.length) {
    $(".puzzle-char.active").removeClass("active");
    $next.closest(".puzzle-char").addClass("active");
    activeCell = $next.closest(".puzzle-char");
  }
}

function flashAndReset($cell, ms = 800) {
  setTimeout(() => {
    $cell.find(".letter-box").text("").css("color", defaultColor);
  }, ms);
}

function hideNumber(num) {
  const $cells = $(`.puzzle-char[data-number="${num}"] .letter-box`);
  if ($cells.length === 0) return;

  let allSolved = $cells.toArray().every(el => $(el).data("solved") === true);
  if (allSolved) {
    $(`.puzzle-char[data-number="${num}"] .number`).addClass("hide");
    let key = $(`.puzzle-char[data-number="${num}"] .letter-box`).first().text();
    $("#key-"+key).addClass("disabled");
  }
}

function renderLives() {
  const $container = $("#lives-container");
  $container.empty();
  for (let i = 1; i <= maxMistakes; i++) {
    $("<span>").addClass("life").attr("id", `life${i}`).text("◯").appendTo($container);
  }
}

function loseLife() {
  mistakes++;
  $(`#life${mistakes}`).text("✖").css("color", "var(--wrong-color)");
  if (mistakes >= maxMistakes) {
    $("body").addClass("finished");
    const $status = $("#status");
    $status.html(`
      <strong>OOPS!! Game over</strong>
      <div class="next-btn-wrapper">
        <button id="restart-btn">Restart Puzzle</button>
      </div>
    `);

    $("#restart-btn").on("click", function () {
      setTimeout(() => {
        restartGame();
      }, 200);
    });
  }
}

function checkIfPuzzleSolved() {
  let solved = true;
  $(".puzzle-char .letter-box").each(function () {
    if (!$(this).data("solved")) {
      solved = false;
      return false;
    }
  });
  return solved;
}

function showGameFinish() {
  $("body").addClass("finished");
  const $status = $("#status");
  $status.html(`
    <h1>${puzzleData.quote}</h1>
    <strong>${puzzleData.author} - ${puzzleData.who} <br> ${puzzleData.book} [ ${puzzleData.year} ]</strong>
    <div class="next-btn-wrapper">
      <button id="next-btn">Next Puzzle</button>
    </div>
  `);

  $("#next-btn").on("click", function () {
    $status.empty();
    setTimeout(() => {
      loadPuzzle();
      $("body").removeClass("finished");
      $(".key").removeClass("disabled")
    }, 200);
  });
}

function toggleTheme() {
  $("body").toggleClass('dark');
}

function toggleKeyboard(){
  $("#keyboard").toggleClass("hide");
  $(".showKeyboard").toggleClass("active");
}