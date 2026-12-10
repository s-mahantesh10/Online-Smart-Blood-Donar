const db = require('../config/db');

async function getRoadNetwork() {
  const nodes = await db.query(
    `SELECT node_id AS nodeId, node_name AS nodeName, node_type AS nodeType,
            hospital_id AS hospitalId, CAST(latitude AS DOUBLE) AS latitude,
            CAST(longitude AS DOUBLE) AS longitude
     FROM road_nodes`
  );
  const edges = await db.query(
    `SELECT source_node_id AS sourceNodeId, target_node_id AS targetNodeId,
            CAST(distance_km AS DOUBLE) AS distanceKm, road_name AS roadName,
            (is_bidirectional = 1) AS bidirectional
     FROM road_edges`
  );
  return { nodes, edges };
}

module.exports = {
  getRoadNetwork
};
