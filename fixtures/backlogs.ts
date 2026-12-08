import type { BacklogConfiguration } from "azure-devops-extension-api/Work";

export function backlogFixture(
  requirement = "User Story",
  behavior = "asRequirements",
  task = "Task",
) {
  const level = (id: string, name: string, rank: number, types: string[]) => ({
    id,
    name,
    rank,
    color: "009ccc",
    workItemTypes: types.map((name) => ({ name })),
  });
  return {
    bugsBehavior: behavior,
    portfolioBacklogs: [
      level("Microsoft.EpicCategory", "Epics", 4, ["Epic"]),
      ...(requirement === "Issue"
        ? []
        : [level("Microsoft.FeatureCategory", "Features", 3, ["Feature"])]),
    ],
    requirementBacklog: level(
      "Microsoft.RequirementCategory",
      "Requirements",
      2,
      [requirement],
    ),
    taskBacklog: level("Microsoft.TaskCategory", "Tasks", 1, [task]),
  } as unknown as BacklogConfiguration;
}

export const bugCategoriesFixture = {
  value: [
    {
      referenceName: "Microsoft.BugCategory",
      workItemTypes: [{ name: "Bug" }],
    },
  ],
};

export const typeMetadataFixture = {
  value: [
    { name: "Epic", color: "ff7b00" },
    { name: "Feature", color: "773b93" },
    { name: "User Story", color: "009ccc" },
    { name: "Bug", color: "cc293d" },
    { name: "Task", color: "a4880a" },
  ].map((type) => ({
    ...type,
    states: [
      { name: "New", color: "b2b2b2" },
      { name: "Active", color: "007acc" },
      { name: "Closed", color: "339933" },
    ],
  })),
};
