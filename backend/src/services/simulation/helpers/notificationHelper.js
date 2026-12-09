export const addNotification = (gameState, notification) => {
  const { type = "SYSTEM", message } = typeof notification === "string"
    ? { message: notification }
    : notification;
  if (!gameState._pendingNotifications) {
    gameState._pendingNotifications = [];
  }
  gameState._pendingNotifications.push({
    gameStateId: gameState._id,
    type,
    message,
    read: false,
    createdAt: new Date(),
  });
};
