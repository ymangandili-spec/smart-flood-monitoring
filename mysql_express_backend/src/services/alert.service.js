async function createAlertForReading(connection, device, readingStatus) {
  if (!["WARNING", "DANGER"].includes(readingStatus)) {
    return null;
  }

  const message =
    readingStatus === "WARNING"
      ? `${device.sensor_name} reported warning water level.`
      : `${device.sensor_name} reported dangerous flood level.`;

  const [result] = await connection.execute(
    `
    INSERT INTO alerts (device_id, alert_type, message)
    VALUES (?, ?, ?)
    `,
    [device.id, readingStatus, message],
  );

  return {
    id: result.insertId,
    alert_type: readingStatus,
    message,
  };
}

module.exports = {
  createAlertForReading,
};

