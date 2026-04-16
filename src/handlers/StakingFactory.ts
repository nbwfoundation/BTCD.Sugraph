import { StakingContractCreated } from '../../generated/StakingFactory/StakingFactoryContract';
import { getStakingContract } from '../entities/StakingContract';
import { getUser } from '../entities/User';

export function handleStakingContractCreated(event: StakingContractCreated): void {
  const stakingContract = getStakingContract(event.params.stakingContract.toHexString());
  stakingContract.createdAt = event.block.timestamp.toI32();

  const owner = getUser(event.params.user);
  stakingContract.owner = owner.id;

  stakingContract.save();
}
