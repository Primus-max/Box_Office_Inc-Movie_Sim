import "./helpers/testEnv.js";

import { randomUUID } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import app from "../src/app.js";
import env from "../src/config/envConfig.js";
import GameState from "../src/models/GameState.js";
import HistoricRecord from "../src/models/HistoricRecord.js";
import Movie from "../src/models/Movie.js";
import Studio from "../src/models/Studio.js";
import User from "../src/models/User.js";

test("theatrical premiere persists studio results exactly once and preserves other bookings", async (t) => {
  const uri = process.env.BOXOFFICE_TEST_MONGO_URI;
  const replicaSet = uri ? null : await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const dbName = `boxoffice_premiere_test_${randomUUID().replaceAll("-", "")}`;
  await mongoose.connect(uri || replicaSet.getUri(), { dbName });
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await replicaSet?.stop();
  });

  const openingBalance = 20_000_000;
  const user = await User.create({ username: "premiere_test", email: "premiere@example.com", password: "Password123!" });
  const studio = await Studio.create({ name: "Premiere Test", owner: user._id, money: openingBalance });
  const movie = await Movie.create({
    title: "First Premiere", studioId: studio._id, scriptId: "script", leadActorId: "lead",
    directorId: "director", crewTeamId: "crew", createdWeek: 1, status: "READY_FOR_RELEASE",
    franchiseId: null, budget: 5_000_000, quality: 80, hype: 70,
    supportingActorIds: ["booked"],
  });
  const otherMovie = await Movie.create({
    title: "Still Filming", studioId: studio._id, scriptId: "other-script", leadActorId: "booked",
    directorId: "other-director", crewTeamId: "other-crew", createdWeek: 20, status: "PRODUCTION",
  });
  await GameState.create({
    user: user._id, currentWeek: 21, activeMovies: [movie._id, otherMovie._id],
    ownedScripts: [{ id: "script", quality: 80, audienceAppeal: 80, genres: ["Drama"] }],
    ownedActors: [
      { id: "lead", name: "Lead", status: "BUSY", busyUntilWeek: 30, popularity: 80, actingSkill: 80 },
      { id: "booked", name: "Booked", status: "BUSY", busyUntilWeek: 33 },
    ],
  });

  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const token = jwt.sign({ userId: user._id }, env.JWT_ACCESS_SECRET, { expiresIn: "1h" });
  const release = () => fetch(`http://127.0.0.1:${server.address().port}/api/movies/${movie.id}/release`, {
    method: "POST", headers: { Authorization: `Bearer ${token}` },
  });

  const responses = await Promise.all([release(), release()]);
  const outcomes = await Promise.all(responses.map(async response => ({ status: response.status, body: await response.json() })));
  assert.deepEqual(outcomes.map(outcome => outcome.status).sort(), [200, 400], JSON.stringify(outcomes.map(outcome => outcome.body.message)));
  const result = outcomes.find(outcome => outcome.status === 200).body;
  assert.equal((await Movie.findById(movie.id)).status, "RELEASED");
  const storedState = await GameState.findOne({ user: user._id });
  assert.deepEqual(storedState.movieHistory.map(String), [movie.id]);
  assert.deepEqual(storedState.activeMovies.map(String), [otherMovie.id]);
  assert.equal(storedState.ownedActors[0].status, "AVAILABLE");
  assert.equal(storedState.ownedActors[0].busyUntilWeek, null);
  assert.equal(storedState.ownedActors[1].status, "BUSY");
  assert.equal(storedState.ownedActors[1].busyUntilWeek, 33);
  const storedStudio = await Studio.findById(studio.id);
  assert.equal(storedStudio.money, openingBalance + result.movie.profit);
  assert.equal(storedStudio.stats.moviesReleased, 1);
  assert.equal(await HistoricRecord.countDocuments({ studioId: studio.id, title: movie.title }), 1);
});
