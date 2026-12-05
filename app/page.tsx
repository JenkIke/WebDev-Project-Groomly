import { Suspense } from "react";
import MonthCalender from "@/components/MonthCalender";

const Home = () => {
  return (
    <div className="flex h-svh min-h-140 flex-col">
      <Suspense fallback={<p className="p-6">Loading calender...</p>}>
        <MonthCalender />
      </Suspense>
    </div>
  );
};

export default Home;
