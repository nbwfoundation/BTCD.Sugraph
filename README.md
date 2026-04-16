# Subgraph for the BTCD contract

## Setup a local graph node

- `git clone git@github.com:graphprotocol/graph-node.git`
- `cd graph-node/docker`
- Edit docker-compose.yaml to use PGP node: `ethereum: 'pgp-prod:https://api.elastos.io/pgp'`
- Start the local node: `docker-compose up`


## Deploy subgraph to graph node

```bash
git clone git clone https://github.com/nbwfoundation/BTCD.Subgraph/
cd BTCD.Subgraph
yarn && yarn codegen
yarn build --network pgp-prod
graph create --node http://localhost:8020 btcd-pgp
graph deploy -l "v0.0.1" --ipfs http://localhost:5001 --node http://localhost:8020  btcd-pgp
```

