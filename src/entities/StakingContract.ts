import { StakingContract } from '../../generated/schema';

/**
 * Gets the existing order if any, otherwise create a new one.
 */
export function getStakingContract(stakingContractId: string): StakingContract {
  let existingStakingContract = StakingContract.load(stakingContractId);

  if (existingStakingContract) {
    return existingStakingContract;
  }

  let newStakingContract = new StakingContract(stakingContractId);

  return newStakingContract;
}
