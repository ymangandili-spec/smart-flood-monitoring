exports.up = async function up(knex) {
  await knex.schema.createTable("devices", (table) => {
    table.bigIncrements("id").primary();
    table.string("sensor_name", 120).notNullable();
    table.string("location", 255).notNullable();
    table.string("binding_code", 20).notNullable().unique();
    table.enu("device_status", ["ONLINE", "OFFLINE", "INACTIVE"]).notNullable().defaultTo("OFFLINE");
    table.dateTime("last_seen").nullable();
    table.timestamps(true, true);
    table.index(["device_status", "last_seen"]);
  });

  await knex.schema.createTable("readings", (table) => {
    table.bigIncrements("id").primary();
    table.bigInteger("device_id").unsigned().notNullable()
      .references("id").inTable("devices").onDelete("CASCADE");
    table.decimal("distance_cm", 8, 2).notNullable();
    table.decimal("water_depth_cm", 8, 2).notNullable();
    table.decimal("water_level", 8, 2).notNullable();
    table.enu("status", ["SAFE", "WARNING", "DANGER"]).notNullable();
    table.timestamp("created_at").defaultTo(knex.fn.now());
    table.index(["device_id", "created_at"]);
    table.index(["status", "created_at"]);
  });

  await knex.schema.createTable("alerts", (table) => {
    table.bigIncrements("id").primary();
    table.bigInteger("device_id").unsigned().notNullable()
      .references("id").inTable("devices").onDelete("CASCADE");
    table.enu("alert_type", ["WARNING", "DANGER"]).notNullable();
    table.string("message", 255).notNullable();
    table.boolean("is_read").notNullable().defaultTo(false);
    table.timestamp("created_at").defaultTo(knex.fn.now());
    table.index(["device_id", "created_at"]);
    table.index(["is_read", "created_at"]);
  });

  await knex.schema.createTable("users", (table) => {
    table.bigIncrements("id").primary();
    table.string("name", 120).notNullable();
    table.string("email", 160).notNullable().unique();
    table.string("password_hash", 255).notNullable();
    table.enu("role", ["ADMIN"]).notNullable().defaultTo("ADMIN");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("sms_logs", (table) => {
    table.bigIncrements("id").primary();
    table.bigInteger("device_id").unsigned().notNullable()
      .references("id").inTable("devices").onDelete("CASCADE");
    table.string("phone_number", 30).notNullable();
    table.string("message", 255).notNullable();
    table.enu("send_status", ["PENDING", "SENT", "FAILED"]).notNullable().defaultTo("PENDING");
    table.timestamp("created_at").defaultTo(knex.fn.now());
    table.index(["device_id", "created_at"]);
    table.index(["send_status", "created_at"]);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("sms_logs");
  await knex.schema.dropTableIfExists("users");
  await knex.schema.dropTableIfExists("alerts");
  await knex.schema.dropTableIfExists("readings");
  await knex.schema.dropTableIfExists("devices");
};

