const express = require("express");
const path = require("path");

const { open } = require("sqlite");
const sqlite3 = require("sqlite3");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());

const dbPath = path.join(__dirname, "covid19IndiaPortal.db");
let db = null;

const initializeDbAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    });
    app.listen(3000, () => {
      console.log("Server Running on http://localhost:3000");
    });
  } catch (e) {
    console.log(e.message);
    process.exit(1);
  }
};

initializeDbAndServer();

//login API
app.post("/login/", async (request, response) => {
  const { username, password } = request.body;
  isUserExistsQuery = `SELECT * FROM user WHERE username = '${username}';`;
  const dbUser = await db.get(isUserExistsQuery);
  if (dbUser === undefined) {
    response.status(400);
    response.send("Invalid user");
  } else {
    const isValidPassword = await bcrypt.compare(password, dbUser.password);
    if (isValidPassword === true) {
      const payload = { username: username };
      const jwtToken = jwt.sign(payload, "secret_key");
      response.send({ jwtToken: jwtToken });
    } else {
      response.status(400);
      response.send("Invalid password");
    }
  }
});

const authenticateToken = (request, response, next) => {
  let jwtToken;
  const authHeader = request.headers["authorization"];
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(" ")[1];
  }
  if (jwtToken === undefined) {
    response.status(401);
    response.send("Invalid JWT Token");
  } else {
    jwt.verify(jwtToken, "secret_key", async (error, payload) => {
      if (error) {
        response.status(401);
        response.send("Invalid JWT Token");
      } else {
        next();
      }
    });
  }
};

app.get("/states/", authenticateToken, async (request, response) => {
  const getStatesQuery = `SELECT * FROM state `;
  const dbStatesList = await db.all(getStatesQuery);
  const result = dbStatesList.map((each) => ({
    stateId: each.state_id,
    stateName: each.state_name,
    population: each.population,
  }));
  response.send(result);
});

//get state
app.get("/states/:stateId/", authenticateToken, async (request, response) => {
  const { stateId } = request.params;
  const getStateQuery = `SELECT * FROM state WHERE state_id = ${stateId};`;
  const dbResponse = await db.get(getStateQuery);
  const result = {
    stateId: dbResponse.state_id,
    stateName: dbResponse.state_name,
    population: dbResponse.population,
  };
  response.send(result);
});

//create district
app.post("/districts/", authenticateToken, async (request, response) => {
  const { districtName, stateId, cases, cured, active, deaths } = request.body;
  const createDistrictQuery = `INSERT INTO district
     (district_name,state_id,cases,cured,active,deaths)
     VALUES('${districtName}',${stateId},${cases},${cured},${active},${deaths});`;
  const dbDistrict = await db.run(createDistrictQuery);
  response.send("District Successfully Added");
});

//get district
app.get(
  "/districts/:districtId/",
  authenticateToken,
  async (request, response) => {
    const { districtId } = request.params;
    const getDistrictQuery = `SELECT * FROM district WHERE district_id = ${districtId};`;
    const dbGetDistrict = await db.get(getDistrictQuery);
    const result = {
      districtId: dbGetDistrict.district_id,
      districtName: dbGetDistrict.district_name,
      stateId: dbGetDistrict.state_id,
      cases: dbGetDistrict.cases,
      cured: dbGetDistrict.cured,
      active: dbGetDistrict.active,
      deaths: dbGetDistrict.deaths,
    };
    response.send(result);
  }
);

//delete district
app.delete(
  "/districts/:districtId/",
  authenticateToken,
  async (request, response) => {
    const { districtId } = request.params;
    const deleteDistrictQuery = `DELETE FROM district WHERE district_id = ${districtId};`;
    const dbDelete = await db.run(deleteDistrictQuery);
    response.send("District Removed");
  }
);

//update district
app.put(
  "/districts/:districtId/",
  authenticateToken,
  async (request, response) => {
    const { districtId } = request.params;
    const {
      districtName,
      stateId,
      cases,
      cured,
      active,
      deaths,
    } = request.body;
    const updateDistrictQuery = `UPDATE district
     SET district_name = '${districtName}',
      state_id = ${stateId},
     cases = ${cases},
     cured = ${cured},
     active = ${active},deaths = ${deaths}`;
    const dbUpdate = await db.run(updateDistrictQuery);
    response.send("District Details Updated");
  }
);

//statistics
app.get(
  "/states/:stateId/stats/",
  authenticateToken,
  async (request, response) => {
    const { stateId } = request.params;
    const getDistrictDataQuery = `SELECT 
    SUM(cases) AS totalCases,
    SUM(cured) AS totalCured,
    SUM(active) AS totalActive,
    SUM(deaths) AS totalDeaths
    FROM district WHERE state_id = ${stateId};`;
    const dbData = await db.get(getDistrictDataQuery);
    response.send(dbData);
  }
);

module.exports = app;
