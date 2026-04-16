# BTCD 合约子图（Subgraph）

## 搭建本地 Graph 节点

- `git clone git@github.com:graphprotocol/graph-node.git`
- `cd graph-node/docker`
- 编辑 `docker-compose`，使 ESC 节点生效：`ethereum: 'pgp-prod:https://api.elastos.io/pgp'`
- 启动本地节点：`docker-compose up`

## 将子图部署到 Graph 节点

`git clone https://github.com/nbwfoundation/BTCD.Subgraph/`

`cd BTCD.Subgraph`

`yarn && yarn codegen`

`yarn build --network pgp-prod`

`graph create --node http://localhost:8020 btcd-pgp`

`graph deploy -l "v0.0.1" --ipfs http://localhost:5001 --node http://localhost:8020 btcd-pgp`
