// 설계도 하나를 그리는 R3F 컴포넌트. 재질은 모든 표본이 공유한다(정점 색 + flatShading).
import { forwardRef, useMemo } from "react";
import type { GroupProps } from "@react-three/fiber";
import * as THREE from "three";
import { getSpecimen } from "./build";
import { SPECIMEN_GLOW, SPECIMEN_SOLID } from "./materials";
import { recipeKey } from "./recipe";
import type { SpecimenRecipe } from "./types";

type Props = GroupProps & {
  recipe: SpecimenRecipe;
  castShadow?: boolean;
};

export const Specimen = forwardRef<THREE.Group, Props>(function Specimen({ recipe, castShadow = false, ...rest }, ref) {
  const key = recipeKey(recipe);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(() => getSpecimen(recipe), [key]);
  return (
    <group ref={ref} {...rest}>
      <mesh geometry={built.solid} material={SPECIMEN_SOLID} castShadow={castShadow} receiveShadow={castShadow} />
      {built.glow && <mesh geometry={built.glow} material={SPECIMEN_GLOW} />}
    </group>
  );
});
