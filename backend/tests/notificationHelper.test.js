import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Notification from "../src/models/Notification.js";
import { addNotification } from "../src/services/simulation/helpers/notificationHelper.js";
import { processLoanRepayments } from "../src/services/simulation/engines/loanRepaymentEngine.js";

test("weekly loan warnings and normal messages can be saved as notifications", async () => {
  const gameState = { _id: new mongoose.Types.ObjectId(), currentWeek: 34 };
  const studio = { money: -100, negativeCashWeeks: 1, loans: [{ weeklyRepayment: 100, weeksRemaining: 3 }] };

  processLoanRepayments(studio, gameState, addNotification);
  addNotification(gameState, "Production resumed.");

  const notifications = gameState._pendingNotifications.map(data => new Notification(data));
  assert.equal(notifications.length, 2);
  await Promise.all(notifications.map(notification => notification.validate()));
  assert.equal(notifications[0].type, "WARNING");
  assert.match(notifications[0].message, /negative balance for 2 weeks/);
  assert.equal(notifications[1].type, "SYSTEM");
  assert.equal(notifications[1].message, "Production resumed.");
});
