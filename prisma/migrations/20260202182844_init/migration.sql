-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "targetPuzzleRating" INTEGER NOT NULL DEFAULT 1805,
    "targetClubRanking" INTEGER NOT NULL DEFAULT 12,
    "currentPuzzleRating" INTEGER NOT NULL DEFAULT 1605,
    "currentRapidRating" INTEGER NOT NULL DEFAULT 1200,
    "currentClubRanking" INTEGER NOT NULL DEFAULT 16,
    "totalClubPlayers" INTEGER NOT NULL DEFAULT 50,
    "winsVsHigherRanked" INTEGER NOT NULL DEFAULT 0,
    "otbWins" INTEGER NOT NULL DEFAULT 0,
    "otbDraws" INTEGER NOT NULL DEFAULT 0,
    "otbLosses" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Week" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weekNumber" INTEGER NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "themeA" TEXT NOT NULL,
    "themeB" TEXT NOT NULL,
    "puzzleStart" INTEGER,
    "puzzleEnd" INTEGER,
    "rapidStart" INTEGER,
    "rapidEnd" INTEGER,
    "highlightMoment" TEXT,
    "planId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Week_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DayEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "dayOfWeek" TEXT NOT NULL,
    "theme" TEXT NOT NULL,
    "puzzlesDone" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "weekId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DayEntry_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "Week" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RapidGame" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "result" TEXT NOT NULL,
    "keyTakeaway" TEXT,
    "pgn" TEXT,
    "link" TEXT,
    "analyzed" BOOLEAN NOT NULL DEFAULT false,
    "weekId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RapidGame_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "Week" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OTBGame" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "opponent" TEXT NOT NULL,
    "opponentRating" INTEGER,
    "result" TEXT NOT NULL,
    "keyTakeaway" TEXT,
    "wasHigherRanked" BOOLEAN NOT NULL DEFAULT false,
    "reviewed" BOOLEAN NOT NULL DEFAULT false,
    "reviewNotes" TEXT,
    "weekId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OTBGame_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "Week" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reviewType" TEXT NOT NULL,
    "puzzleRatingStart" INTEGER,
    "puzzleRatingCurrent" INTEGER,
    "clubRankingStart" INTEGER,
    "clubRankingCurrent" INTEGER,
    "otbRecord" TEXT,
    "otbWinRate" REAL,
    "winsVsHigherRanked" INTEGER,
    "rapidRatingStart" INTEGER,
    "rapidRatingCurrent" INTEGER,
    "feelingStatus" TEXT,
    "feelingOther" TEXT,
    "whatsWorking" TEXT,
    "whatsNotWorking" TEXT,
    "adjustments" TEXT,
    "nextSteps" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Takeaway" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "tags" TEXT,
    "opening" TEXT,
    "mistakeType" TEXT,
    "gameId" TEXT,
    "gameType" TEXT,
    "date" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyTacticsReminder" BOOLEAN NOT NULL DEFAULT true,
    "rapidGameReminder" BOOLEAN NOT NULL DEFAULT true,
    "otbReviewReminder" BOOLEAN NOT NULL DEFAULT true,
    "reminderTime" TEXT NOT NULL DEFAULT '09:00',
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "passcodeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "passcodeHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Week_planId_weekNumber_key" ON "Week"("planId", "weekNumber");

-- CreateIndex
CREATE UNIQUE INDEX "DayEntry_weekId_date_key" ON "DayEntry"("weekId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "OTBGame_weekId_key" ON "OTBGame"("weekId");

-- CreateIndex
CREATE UNIQUE INDEX "Review_reviewType_key" ON "Review"("reviewType");
