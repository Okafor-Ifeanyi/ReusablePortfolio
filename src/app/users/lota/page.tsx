import Home from "@/themes/lota";
import { isThemeUnderRepair } from "@/lib/themes";
import { UnderRepair } from "@/components/UnderRepair";

const page = () => {
  if (isThemeUnderRepair("lota")) return <UnderRepair themeName="Lota" />;
  return <Home />;
};

export default page;
