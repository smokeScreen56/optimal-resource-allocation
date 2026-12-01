import { createContext, useContext, useState } from 'react';
import { allocationApi } from '../api/client.js';

const AllocationContext = createContext(null);

export function AllocationProvider({ children }) {
  const [activeAllocation, setActiveAllocation] = useState(null);
  const [comparisonRuns, setComparisonRuns] = useState({});

  function recordRun(allocation) {
    if (!allocation) return;
    setActiveAllocation(allocation);
    setComparisonRuns((prev) => ({
      ...prev,
      [allocation.algorithm]: allocation
    }));
  }

  async function selectAllocationById(id) {
    const full = await allocationApi.getById(id);
    setActiveAllocation(full);
    return full;
  }

  return (
    <AllocationContext.Provider
      value={{
        activeAllocation,
        setActiveAllocation,
        comparisonRuns,
        recordRun,
        selectAllocationById
      }}
    >
      {children}
    </AllocationContext.Provider>
  );
}

export function useAllocation() {
  const ctx = useContext(AllocationContext);
  if (!ctx) throw new Error('useAllocation must be used within AllocationProvider');
  return ctx;
}

